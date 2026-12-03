"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Link2, Upload, Sparkles, Type, Loader2, Search, Clock, Film, Scissors, Plus, Trash2, Smartphone, Download,
} from "lucide-react";
import { submitQuick, probeSource, uploadVideo, ProbeResult } from "@/lib/api";
import { CaptionOptions } from "@/components/CaptionOptions";

// ── time helpers ────────────────────────────────────────────────────────────────
function fmtTime(sec: number): string {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}

function parseTime(text: string): number | null {
  const parts = text.trim().split(":").map((p) => p.trim());
  if (!parts.length || parts.some((p) => p === "" || isNaN(Number(p)))) return null;
  return parts.reduce((acc, p) => acc * 60 + Number(p), 0);
}

function TimeInput({ value, onCommit, label }: { value: number; onCommit: (v: number) => void; label: string }) {
  const [text, setText] = useState(fmtTime(value));
  useEffect(() => setText(fmtTime(value)), [value]);
  const commit = () => {
    const v = parseTime(text);
    if (v === null) setText(fmtTime(value));
    else onCommit(v);
  };
  return (
    <label className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-zinc-500 font-semibold">
      {label}
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), commit())}
        className="w-28 bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-sm text-zinc-100 font-mono text-center focus:outline-none focus:border-indigo-500"
      />
    </label>
  );
}

function Tick({
  checked, onChange, label, hint, disabled,
}: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; disabled?: boolean }) {
  return (
    <label className={`flex items-start gap-2.5 text-sm select-none ${disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 mt-0.5 rounded accent-indigo-500"
      />
      <span>
        <span className="text-zinc-200 font-medium">{label}</span>
        {hint && <span className="block text-[11px] text-zinc-500 font-normal">{hint}</span>}
      </span>
    </label>
  );
}

function StepLabel({ n, icon, text }: { n: number; icon: React.ReactNode; text: string }) {
  return (
    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-300">
      <span className="w-5 h-5 rounded-full bg-zinc-800 text-zinc-400 text-[10px] flex items-center justify-center">{n}</span>
      {icon}
      {text}
    </div>
  );
}

interface Section {
  id: number;
  start: number;
  end: number;
  title: string;
}

/** Already 9:16 (within 2%)? Then captions are burned straight on and reframe is skipped. */
function isVertical(p: ProbeResult | null): boolean {
  return !!p && !!p.width && !!p.height && Math.abs(p.width / p.height / (9 / 16) - 1) <= 0.02;
}

export default function QuickPage() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const idRef = useRef(1);

  const [mode, setMode] = useState<"download" | "own">("download");

  // source + probe
  const [sourceInput, setSourceInput] = useState("");
  const sourceInputRef = useRef<string>("");
  const [probe, setProbe] = useState<ProbeResult | null>(null);
  const [probing, setProbing] = useState(false);
  const [uploadPct, setUploadPct] = useState<number | null>(null);

  // sections (download mode)
  const [sections, setSections] = useState<Section[]>([]);

  // output options
  const [reframe, setReframe] = useState(false);
  const [captions, setCaptions] = useState(true);
  const [titleText, setTitleText] = useState("");
  const [captionPos, setCaptionPos] = useState<"middle" | "seam">("middle");
  const [captionPreset, setCaptionPreset] = useState("streamer");
  const [font, setFont] = useState("");
  const [language, setLanguage] = useState("auto");
  const [hindiQuality, setHindiQuality] = useState<"fast" | "best">("fast");

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const duration = probe?.duration ?? 0;
  const vertical = isVertical(probe);
  // Captions are laid out for 9:16, so anything else must be reframed for them.
  const effReframe = vertical ? false : reframe || captions;
  const needsRender = captions || effReframe;
  const reframeLocked = !!probe && (vertical || captions);

  const switchMode = (m: "download" | "own") => {
    if (m === mode) return;
    setMode(m);
    setProbe(null);
    setSourceInput("");
    sourceInputRef.current = "";
    setSections([]);
    setError(null);
  };

  const analyze = async (src?: unknown) => {
    const candidate = typeof src === "string" ? src : sourceInputRef.current;
    const value = candidate.trim().replace(/^"|"$/g, "");
    if (!value) return setError(mode === "own" ? "Upload a video or paste its file path first." : "Paste a video link or a local file path first.");
    setError(null);
    setProbing(true);
    setProbe(null);
    try {
      const info = await probeSource(value);
      if (info.is_live) {
        setError("This is a live stream. Record it on the main page first, then use the saved video here.");
        return;
      }
      setProbe(info);
      setSourceInput(info.source);
      sourceInputRef.current = info.source;
      const dur = info.duration ?? 0;
      setSections([{ id: idRef.current++, start: 0, end: dur > 0 ? Math.min(dur, 45) : 45, title: "" }]);
    } catch (e: any) {
      setError(e.message || "Could not read this video");
    } finally {
      setProbing(false);
    }
  };

  const onFilePicked = async (file: File) => {
    setError(null);
    setProbe(null);
    setUploadPct(0);
    try {
      const path = await uploadVideo(file, setUploadPct);
      setSourceInput(path);
      sourceInputRef.current = path;
      await analyze(path);
    } catch (e: any) {
      setError(e.message || "Upload failed");
    } finally {
      setUploadPct(null);
    }
  };

  // ── sections ──
  const updateSection = (id: number, patch: Partial<Section>) =>
    setSections((list) => list.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const removeSection = (id: number) => setSections((list) => (list.length > 1 ? list.filter((s) => s.id !== id) : list));
  const addSection = () =>
    setSections((list) => {
      const last = list[list.length - 1];
      let start = last ? last.end : 0;
      if (duration > 0 && start >= duration - 1) start = Math.max(0, duration - 30);
      const end = duration > 0 ? Math.min(duration, start + 30) : start + 30;
      return [...list, { id: idRef.current++, start, end, title: "" }];
    });
  const sectionError = (s: Section): string | null => {
    if (s.end - s.start < 1) return "To must be at least 1 second after From";
    if (duration > 0 && s.end > duration + 0.5) return `Past the end of the video (${fmtTime(duration)})`;
    return null;
  };

  const totalSelected = sections.reduce((a, s) => a + Math.max(0, s.end - s.start), 0);

  const outcome = (() => {
    if (!probe) return "";
    if (mode === "download" && !needsRender) {
      return "Raw: each section is cut without re-encoding (fastest). Starts a second or so early, at the nearest keyframe, so you have room to trim.";
    }
    const parts: string[] = [];
    if (effReframe) parts.push("9:16 reframe");
    if (captions) parts.push("animated captions");
    return `${mode === "download" ? "Cut section(s), then " : "Your video, then "}${parts.join(" + ")}.`;
  })();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!probe) return setError("Analyze the video first.");
    if (mode === "own" && !needsRender) {
      return setError("Tick Captions (or Reframe) first, otherwise there is nothing to do.");
    }
    if (mode === "download") {
      if (!sections.length) return setError("Add at least one section.");
      const bad = sections.map(sectionError).find(Boolean);
      if (bad) return setError(bad);
    }

    setIsLoading(true);
    try {
      const res = await submitQuick({
        mode,
        source: probe.source,
        sections: mode === "download" ? sections.map((s) => ({ start: s.start, end: s.end, title: needsRender ? s.title : "" })) : [],
        reframe: effReframe,
        captions,
        title: mode === "own" && needsRender ? titleText : "",
        preset: captionPreset,
        font,
        language,
        hindi_quality: hindiQuality,
        caption_pos: captionPos,
      });
      router.push(`/jobs/${res.jobId}`);
    } catch (err: any) {
      setError(err.message || "Failed to start the job");
      setIsLoading(false);
    }
  };

  const submitLabel = (() => {
    if (!probe) return "Analyze a video to continue";
    if (mode === "own") return needsRender ? "Make my video" : vertical ? "Tick Captions to continue" : "Tick Captions or Reframe";
    const n = sections.length;
    return `${needsRender ? "Make" : "Download"} ${n} ${n === 1 ? "section" : "sections"} (${fmtTime(totalSelected)})`;
  })();

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-indigo-500/20 bg-indigo-500/10 text-indigo-400 text-xs font-semibold uppercase tracking-wider">
          <Scissors className="w-3.5 h-3.5" /> Quick Edit
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
          You pick the parts, <span className="gradient-text">the tool does the rest</span>
        </h1>
        <p className="text-zinc-400 max-w-xl mx-auto text-sm">
          No AI clip picking here. Download exact sections, or add captions to a video you already edited.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="glass-card p-6 sm:p-8 space-y-7">
        {/* ── Mode ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {[
            { id: "download" as const, icon: <Download className="w-4 h-4" />, label: "Download section(s)", desc: "From a link: cut parts, then optional 9:16 + captions" },
            { id: "own" as const, icon: <Film className="w-4 h-4" />, label: "My own video", desc: "Already downloaded or edited: add captions at the end" },
          ].map((m) => (
            <button
              type="button"
              key={m.id}
              onClick={() => switchMode(m.id)}
              className={`p-3.5 rounded-xl border text-left transition-all ${
                mode === m.id
                  ? "border-indigo-500 bg-indigo-500/15 ring-1 ring-indigo-500/50"
                  : "border-zinc-800/80 bg-zinc-950/40 hover:border-zinc-700"
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-bold text-zinc-100">{m.icon}{m.label}</div>
              <div className="text-[11px] text-zinc-400 mt-1">{m.desc}</div>
            </button>
          ))}
        </div>

        {/* ── 1. Source ── */}
        <section className="space-y-3 pt-5 border-t border-zinc-800/80">
          <StepLabel n={1} icon={<Link2 className="w-4 h-4 text-indigo-400" />} text={mode === "own" ? "Your video" : "Video"} />
          <div className="flex gap-2">
            <input
              type="text"
              placeholder={
                mode === "own"
                  ? "Full path of your exported video (or use Upload below)"
                  : "YouTube / Twitch link, or a local file path"
              }
              value={sourceInput}
              onChange={(e) => {
                setSourceInput(e.target.value);
                sourceInputRef.current = e.target.value;
                setProbe(null);
              }}
              onPaste={(e) => {
                const text = e.clipboardData.getData("text");
                if (text) {
                  sourceInputRef.current = text;
                  setTimeout(() => analyze(text), 0);
                }
              }}
              onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), analyze())}
              className="flex-1 min-w-0 bg-zinc-950/80 border border-zinc-800 rounded-xl px-4 py-3 text-sm placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500"
            />
            <button
              type="button"
              onClick={() => analyze()}
              disabled={probing}
              className="px-4 rounded-xl bg-indigo-500/90 hover:bg-indigo-500 text-white text-sm font-semibold flex items-center gap-1.5 disabled:opacity-60"
            >
              {probing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              Analyze
            </button>
          </div>
          <div className="flex items-center gap-3 text-xs text-zinc-500">
            <span>or</span>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploadPct !== null}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-800 hover:border-zinc-700 text-zinc-300"
            >
              <Upload className="w-3.5 h-3.5" /> Upload a video file
            </button>
            {uploadPct !== null && <span className="text-indigo-400">Uploading… {uploadPct}%</span>}
            <input
              ref={fileRef}
              type="file"
              accept="video/mp4,video/quicktime,video/webm,video/x-matroska,.mkv"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && onFilePicked(e.target.files[0])}
            />
          </div>

          {probing && (
            <div className="text-xs text-zinc-400 flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Reading video info…
            </div>
          )}

          {probe && (
            <div className="flex gap-3 items-center p-3 rounded-xl border border-zinc-800 bg-zinc-950/50">
              {probe.thumbnail ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={probe.thumbnail} alt="" className="w-28 h-16 object-cover rounded-lg flex-none" />
              ) : (
                <div className="w-28 h-16 rounded-lg bg-zinc-900 flex items-center justify-center flex-none">
                  <Film className="w-6 h-6 text-zinc-600" />
                </div>
              )}
              <div className="min-w-0 space-y-1">
                <div className="text-sm font-semibold text-zinc-100 truncate">{probe.title}</div>
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  <span className="px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {fmtTime(duration)}
                  </span>
                  {probe.width && probe.height && (
                    <span className="px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400">
                      {probe.width}×{probe.height}
                    </span>
                  )}
                  {vertical && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 flex items-center gap-1">
                      <Smartphone className="w-3 h-3" /> Already 9:16
                    </span>
                  )}
                  {probe.channel && <span className="px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400">{probe.channel}</span>}
                </div>
              </div>
            </div>
          )}

          {probe?.processing && (
            <div className="p-3 text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl">
              ⏳ YouTube is still processing this stream. Try again later, or use a saved copy.
            </div>
          )}
        </section>

        {/* ── 2. Sections (download mode) ── */}
        {probe && mode === "download" && (
          <section className="space-y-3 pt-5 border-t border-zinc-800/80">
            <StepLabel n={2} icon={<Scissors className="w-4 h-4 text-purple-400" />} text="Sections to download" />
            <div className="space-y-2.5">
              {sections.map((s, idx) => {
                const err = sectionError(s);
                return (
                  <div key={s.id} className="p-3 rounded-xl border border-zinc-800 bg-zinc-950/40 space-y-2.5">
                    <div className="flex flex-wrap items-end gap-3">
                      <span className="w-6 h-6 rounded-full bg-zinc-800 text-zinc-400 text-[11px] flex items-center justify-center mb-1.5">
                        {idx + 1}
                      </span>
                      <TimeInput label="From" value={s.start} onCommit={(v) => updateSection(s.id, { start: v })} />
                      <span className="text-zinc-600 pb-2">→</span>
                      <TimeInput label="To" value={s.end} onCommit={(v) => updateSection(s.id, { end: v })} />
                      <div className="pb-2 text-xs text-indigo-300 font-bold">{fmtTime(Math.max(0, s.end - s.start))}</div>
                      <div className="flex-1" />
                      {sections.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeSection(s.id)}
                          aria-label={`Remove section ${idx + 1}`}
                          className="p-2 rounded-lg border border-zinc-800 hover:border-rose-500/50 text-zinc-400 hover:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    {needsRender && (
                      <input
                        type="text"
                        maxLength={80}
                        placeholder="Title on this video (optional)"
                        value={s.title}
                        onChange={(e) => updateSection(s.id, { title: e.target.value })}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
                      />
                    )}
                    {err && <div className="text-[11px] text-rose-400">{err}</div>}
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              onClick={addSection}
              disabled={sections.length >= 30}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-zinc-800 hover:border-zinc-700 text-zinc-300"
            >
              <Plus className="w-3.5 h-3.5" /> Add section
            </button>
            <p className="text-[11px] text-zinc-500">
              Times like <span className="font-mono">1:23:45</span>, <span className="font-mono">12:30</span> or seconds. One extra second is
              kept on each side so you can trim.
            </p>
          </section>
        )}

        {/* ── 3. Output ── */}
        {probe && (
          <section className="space-y-4 pt-5 border-t border-zinc-800/80">
            <StepLabel n={mode === "download" ? 3 : 2} icon={<Type className="w-4 h-4 text-yellow-400" />} text="What to do with it" />
            <div className="space-y-3">
              <Tick
                checked={effReframe}
                onChange={setReframe}
                disabled={reframeLocked}
                label="Reframe to 9:16"
                hint={
                  vertical
                    ? "Already 9:16, so nothing to reframe."
                    : captions
                    ? "Needed for captions: they are laid out for a 9:16 frame."
                    : "Webcam on top + gameplay below, or blurred-fit, picked automatically."
                }
              />
              <Tick
                checked={captions}
                onChange={setCaptions}
                label="Animated captions"
                hint={mode === "own" ? "Whisper transcribes your video; your audio is kept untouched." : "Whisper transcribes each section."}
              />
            </div>

            {mode === "own" && needsRender && (
              <input
                type="text"
                maxLength={80}
                placeholder="Title on video (optional, you type it)"
                value={titleText}
                onChange={(e) => setTitleText(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
              />
            )}

            {captions && !effReframe && (
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Caption position</div>
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { id: "middle" as const, label: "Standard", desc: "Title at the top, captions mid-frame" },
                    { id: "seam" as const, label: "Below the seam", desc: "Matches your split-cam shorts" },
                  ].map((p) => (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() => setCaptionPos(p.id)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        captionPos === p.id
                          ? "border-indigo-500 bg-indigo-500/15 ring-1 ring-indigo-500/50"
                          : "border-zinc-800/80 bg-zinc-950/40 hover:border-zinc-700"
                      }`}
                    >
                      <div className="text-xs font-bold text-zinc-200">{p.label}</div>
                      <div className="text-[10px] text-zinc-400 mt-0.5">{p.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {captions && (
              <CaptionOptions
                showLook
                preset={captionPreset}
                onPreset={setCaptionPreset}
                font={font}
                onFont={setFont}
                language={language}
                onLanguage={setLanguage}
                hindiQuality={hindiQuality}
                onHindiQuality={setHindiQuality}
              />
            )}

            {outcome && (
              <div className="text-xs text-indigo-200/90 bg-indigo-500/10 border border-indigo-500/20 rounded-xl px-3.5 py-2.5">
                {outcome}
              </div>
            )}
          </section>
        )}

        {error && (
          <div className="p-3 text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl">{error}</div>
        )}

        <button
          type="submit"
          disabled={isLoading || !probe || !!probe?.processing || (mode === "own" && !needsRender)}
          className="w-full py-4 rounded-xl font-bold text-sm tracking-wide bg-gradient-to-r from-indigo-500 via-purple-500 to-indigo-600 hover:opacity-95 text-white shadow-lg shadow-indigo-500/25 flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" /> Starting…
            </>
          ) : (
            <>
              {probe && <Sparkles className="w-4 h-4" />}
              {submitLabel}
            </>
          )}
        </button>
      </form>
    </div>
  );
}
