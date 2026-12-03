"""Quick jobs: the manual-editing helper.

Two workflows, one function (run_quick):

  mode="download"  link (or file path) + one or more sections [start, end]
                   -> cut each section out (fast stream-copy, like the main pipeline)
                   -> optional 9:16 reframe, optional animated captions + title
                   -> both off = the raw section, nothing else.

  mode="own"       a video you already have (downloaded, or edited and exported yourself)
                   -> captions and/or 9:16 reframe only. No download, no cutting.

No AI clip picking and no Gemini here: you choose the parts.
"""
import asyncio
import logging
import os
import re
import shutil
import subprocess
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

import config
from app import update_status
from pipeline.caption import generate_captions
from pipeline.download import (PROCESSING_MSG, _get_video_duration, _is_url, _yt_info,
                               download_video, video_dims)
from pipeline.reframe import _detect_clip_layout, _escape_sub_path, _video_encoder_args, reframe_clip
from pipeline.transcribe import transcribe_video

logger = logging.getLogger("viral_clipper.quick")

# Extra seconds fetched on each side of a section, so you have room to trim later.
PAD_SEC = float(os.getenv("QUICK_PAD_SEC", "1.0"))
SHORT_VIDEO_SEC = 1800       # up to 30 min: download once and cut locally (faster); longer: per-section download
MAX_SECTIONS = 30
MAX_SECTION_SEC = 3600
VERTICAL_TOLERANCE = 0.02    # |aspect / (9:16) - 1| within 2% counts as already 9:16


def _status(job_id: str, stage: str, pct: int, **kw) -> None:
    update_status(job_id, stage, int(pct), kind="quick", **kw)


def _run(cmd: List[str]) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")


def _is_vertical(w: int, h: int) -> bool:
    return w > 0 and h > 0 and abs((w / h) / (9 / 16) - 1) <= VERTICAL_TOLERANCE


def _fmt(sec: float) -> str:
    sec = max(0, int(round(sec)))
    h, m, s = sec // 3600, (sec % 3600) // 60, sec % 60
    return f"{h}:{m:02d}:{s:02d}" if h else f"{m}:{s:02d}"


def _safe_stem(name: str) -> str:
    stem = re.sub(r"[^\w\- ]", "_", Path(name).stem).strip(" _")[:60]
    return stem or "video"


# ── cutting ─────────────────────────────────────────────────────────────────────

def _cut_copy(src: Path, dst: Path, start: float, end: float) -> None:
    """Fast stream-copy cut of [start, end]. The start snaps back to the previous keyframe
    (a bit of extra footage); the end is exact. Falls back to a re-encode if copy fails."""
    base = ["ffmpeg", "-y", "-v", "error", "-ss", f"{start:.2f}", "-to", f"{end:.2f}", "-i", str(src)]
    res = _run(base + ["-map", "0:v:0", "-map", "0:a:0?", "-c", "copy",
                       "-avoid_negative_ts", "make_zero", str(dst)])
    if res.returncode == 0 and dst.exists() and dst.stat().st_size > 0:
        return
    logger.warning(f"Stream-copy cut failed ({res.stderr.strip()[-200:]}); re-encoding this section.")
    res = _run(base + ["-map", "0:v:0", "-map", "0:a:0?", *_video_encoder_args(), "-pix_fmt", "yuv420p",
                       "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(dst)])
    if res.returncode != 0 or not dst.exists() or dst.stat().st_size == 0:
        raise RuntimeError(f"Could not cut the section: {res.stderr.strip()[-300:]}")


def _clean_sections(sections: Optional[List[Dict[str, Any]]], duration: float) -> List[Dict[str, Any]]:
    out: List[Dict[str, Any]] = []
    for s in sections or []:
        try:
            a, b = float(s["start"]), float(s["end"])
        except Exception:
            continue
        a = max(0.0, a)
        if duration > 0:
            b = min(b, duration)
        if b - a < 1.0:
            continue
        out.append({"start": a, "end": b, "title": str(s.get("title") or "").strip()})
    if not out:
        raise RuntimeError("Add at least one section where From is before To (at least 1 second).")
    if len(out) > MAX_SECTIONS:
        raise RuntimeError(f"Too many sections (max {MAX_SECTIONS} per job).")
    for s in out:
        if s["end"] - s["start"] > MAX_SECTION_SEC:
            raise RuntimeError(f"A section is longer than {MAX_SECTION_SEC // 60} minutes. Split it up.")
    return out


async def _get_section_files(source: str, job_dir: Path, sections: List[Dict[str, Any]], job_id: str) -> List[Path]:
    """One local video file per section (each already includes PAD_SEC of margin)."""
    n = len(sections)
    files: List[Path] = []

    if not _is_url(source):  # local file: just cut it
        src = Path(source)
        for i, s in enumerate(sections, 1):
            _status(job_id, f"Cutting section {i}/{n}", 10 + 25 * i // n)
            dst = job_dir / f"section_{i:02d}.mp4"
            await asyncio.to_thread(_cut_copy, src, dst, max(0.0, s["start"] - PAD_SEC), s["end"] + PAD_SEC)
            files.append(dst)
        return files

    info = await asyncio.to_thread(_yt_info, source)
    live = info.get("live_status")
    if info.get("is_live") or live == "is_live":
        raise RuntimeError("This is a live stream. Record it on the main page first, then use the saved video here.")
    if live == "post_live":
        raise RuntimeError(PROCESSING_MSG)
    full_len = float(info.get("duration") or 0)
    for s in sections:
        if full_len and s["start"] >= full_len:
            raise RuntimeError(f"Section starts at {_fmt(s['start'])} but the video is only {_fmt(full_len)} long.")

    if 0 < full_len <= SHORT_VIDEO_SEC:
        # Short video: one download, then stream-copy every section out of it.
        _status(job_id, "Downloading the video", 10)
        meta = await download_video(source, job_dir / "full")
        for i, s in enumerate(sections, 1):
            _status(job_id, f"Cutting section {i}/{n}", 25 + 10 * i // n)
            dst = job_dir / f"section_{i:02d}.mp4"
            await asyncio.to_thread(_cut_copy, meta.source_path, dst,
                                    max(0.0, s["start"] - PAD_SEC), min(full_len, s["end"] + PAD_SEC))
            files.append(dst)
        return files

    # Long video / finished stream: fetch only each section from YouTube.
    for i, s in enumerate(sections, 1):
        _status(job_id, f"Downloading section {i}/{n} ({_fmt(s['start'])}-{_fmt(s['end'])})", 10 + 25 * (i - 1) // n)
        a = max(0.0, s["start"] - PAD_SEC)
        b = s["end"] + PAD_SEC
        if full_len:
            b = min(full_len, b)
        meta = await download_video(source, job_dir / f"dl_{i:02d}", start=a, end=b)
        files.append(meta.source_path)
    return files


# ── rendering ───────────────────────────────────────────────────────────────────

def _burn_only(src: Path, sub: Path, out: Path) -> None:
    """Burn the ASS file onto an already-9:16 video. Audio is copied untouched when possible;
    only the video is re-encoded."""
    vf = f"ass='{_escape_sub_path(sub)}'"
    head = ["ffmpeg", "-y", "-v", "error", "-i", str(src), "-vf", vf, "-map", "0:v:0", "-map", "0:a?",
            *_video_encoder_args(), "-pix_fmt", "yuv420p"]
    tail = ["-movflags", "+faststart", str(out)]
    res = _run(head + ["-c:a", "copy"] + tail)
    if res.returncode != 0:  # audio codec not allowed in mp4 (e.g. opus from a webm): re-encode it
        res = _run(head + ["-c:a", "aac", "-b:a", "192k"] + tail)
    if res.returncode != 0:
        raise RuntimeError(f"ffmpeg caption burn failed: {res.stderr.strip()[-300:]}")


async def run_quick(
    job_id: str,
    source: str,
    mode: str = "download",
    sections: Optional[List[Dict[str, Any]]] = None,
    reframe: bool = False,
    captions: bool = False,
    title: str = "",
    caption_preset: str = "streamer",
    caption_font: Optional[str] = None,
    language: str = "auto",
    hindi_quality: str = "fast",
    caption_pos: str = "middle",
) -> Dict[str, Any]:
    """Section download and/or captions + reframe on your own video. See the module docstring."""
    job_dir = config.DATA_DIR / job_id
    output_dir = config.OUTPUT_DIR / job_id
    job_dir.mkdir(parents=True, exist_ok=True)
    output_dir.mkdir(parents=True, exist_ok=True)

    try:
        t0 = time.perf_counter()
        mode = "own" if mode == "own" else "download"
        source = source.strip().strip('"')
        title = (title or "").strip()
        reframe, captions = bool(reframe), bool(captions)

        # ── 1. get the video file(s) to work on ──
        items: List[Dict[str, Any]] = []   # {file, title, start, end}
        if mode == "own":
            src = Path(source)
            if not src.exists():
                raise FileNotFoundError(f"Video file not found: {source}")
            if not (captions or reframe):
                raise RuntimeError("Tick Captions and/or Reframe, otherwise there is nothing to do.")
            items.append({"file": src, "title": title, "start": 0.0, "end": _get_video_duration(src), "stem": _safe_stem(src.name)})
        else:
            if not _is_url(source) and not Path(source).exists():
                raise FileNotFoundError(f"Video file not found: {source}")
            known_len = 0.0
            if not _is_url(source):
                known_len = _get_video_duration(Path(source))
            secs = _clean_sections(sections, known_len)
            files = await _get_section_files(source, job_dir, secs, job_id)
            for s, f in zip(secs, files):
                items.append({"file": f, "title": s["title"] or title, "start": s["start"], "end": s["end"], "stem": None})
        t_dl = time.perf_counter()

        # ── 2. render each item ──
        n = len(items)
        clips: List[Dict[str, Any]] = []
        for i, it in enumerate(items, 1):
            raw: Path = it["file"]
            dur = _get_video_duration(raw)
            if dur < 0.5:
                raise RuntimeError(f"Section {i} came out empty. Check the From/To times.")
            w, h = video_dims(raw)
            vertical = _is_vertical(w, h)
            # Captions are laid out for a 9:16 frame, so anything that is not 9:16 must be reframed
            # for them. A video that already is 9:16 is never reframed (it would wreck your edit).
            do_reframe = False if vertical else (reframe or captions)
            needs_render = captions or do_reframe
            if mode == "own" and not needs_render:
                raise RuntimeError("This video is already 9:16, so Reframe does nothing. Tick Captions to add them.")
            base_pct = 35 + 63 * (i - 1) // n
            label = f" {i}/{n}" if n > 1 else ""

            note = ""
            if reframe and vertical:
                note = "Already 9:16, so reframe was skipped."
            elif captions and not reframe and do_reframe:
                note = "Not 9:16, so it was reframed to fit the captions."

            if not needs_render:
                layout_type = "raw"
                final = output_dir / f"section_{i:02d}.mp4"
                _status(job_id, f"Saving section{label}", base_pct)
                shutil.copy2(raw, final)
            else:
                sec_dir = job_dir / f"item_{i:02d}"
                sec_dir.mkdir(parents=True, exist_ok=True)

                words = []
                if captions:
                    _status(job_id, f"Transcribing{label} (Whisper)", base_pct)
                    transcript = await transcribe_video(raw, sec_dir, language=language, quality=hindi_quality)
                    for seg in transcript.segments:
                        words.extend(seg.words)

                layout_info: Optional[Dict[str, Any]] = None
                if do_reframe:
                    _status(job_id, f"Finding the layout{label}", base_pct + 20 // n)
                    try:
                        layout_info = await asyncio.to_thread(_detect_clip_layout, raw, 0.0, dur)
                    except Exception as e:  # same safety net as the main export: fall back to the blur fit
                        logger.warning(f"Layout detection failed ({e}); using blur fit.")
                        layout_info = {"layout": "blurred_fit", "confidence": 0.0}
                    layout_type = layout_info.get("layout", "blurred_fit")
                else:
                    # Already 9:16: "seam" matches your split-cam shorts (title on the seam, captions below)
                    layout_type = "split_cam" if caption_pos == "seam" else "single_speaker"

                clip_title = (it["title"] or "").strip()
                sub: Optional[Path] = None
                if captions or clip_title:
                    sub = sec_dir / "captions.ass"
                    await generate_captions(words, 0.0, dur, sub, layout_type=layout_type,
                                            preset=caption_preset, title=clip_title or None,
                                            include_words=captions, font=caption_font)

                suffix = ("_9x16" if do_reframe else "") + ("_cap" if captions else "")
                stem = it["stem"] or f"section_{i:02d}"
                final = output_dir / f"{stem}{suffix}.mp4"
                _status(job_id, f"Rendering{label}", base_pct + 40 // n)
                if do_reframe:
                    _, layout_type = await reframe_clip(raw, 0.0, dur, final, layout_info=layout_info, subtitle_path=sub)
                elif sub is not None:
                    await asyncio.to_thread(_burn_only, raw, sub, final)
                else:
                    shutil.copy2(raw, final)

            ow, oh = video_dims(final)
            label_title = it["title"] or (f"Section {i}: {_fmt(it['start'])}-{_fmt(it['end'])}" if mode == "download"
                                          else final.stem)
            clips.append({
                "id": f"clip_{i:02d}",
                "filename": final.name,
                "path": str(final),
                "url": f"/output/{final.name}",
                "score": None,
                "layout": layout_type,
                "title": label_title,
                "hook_line": "",
                "start": it["start"],
                "end": it["end"],
                "duration": round(_get_video_duration(final), 2),
                "viral_factors": [],
                "reason": "",
                "kind": "quick",
                "orientation": "vertical" if (oh > ow) else "horizontal",
                "note": note,
                "source_start": it["start"],
                "source_end": it["end"],
            })

        import json as _json
        with open(output_dir / "clips.json", "w", encoding="utf-8") as f:
            _json.dump(clips, f, indent=2, ensure_ascii=False)
        t_end = time.perf_counter()
        logger.info(f"[{job_id}] Quick job done: {n} file(s) | get video {t_dl - t0:.1f}s | render {t_end - t_dl:.1f}s")
        _status(job_id, "Completed", 100, status="completed", clips=clips)
        return {"job_id": job_id, "status": "completed", "clips": clips}

    except Exception as e:
        logger.exception(f"Quick job failed for {job_id}: {e}")
        _status(job_id, "Failed", 0, status="failed", error=str(e))
        return {"job_id": job_id, "status": "failed", "error": str(e)}
