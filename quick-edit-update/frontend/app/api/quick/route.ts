import { NextRequest, NextResponse } from "next/server";
import { backendUp, sendJobToBackend, startBackend } from "@/lib/backend";

export const runtime = "nodejs";

const num = (v: any) => (v === null || v === undefined || v === "" || isNaN(Number(v)) ? null : Number(v));

/** Quick Edit jobs: cut section(s) from a link/file, and/or add captions + 9:16 to a video you already have. */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const mode = body.mode === "own" ? "own" : "download";
    const source = typeof body.source === "string" ? body.source.trim() : "";
    if (!source) return NextResponse.json({ error: "Missing source video" }, { status: 400 });

    const captions = body.captions === true;
    const reframe = body.reframe === true;

    let sections: { start: number; end: number; title: string }[] = [];
    if (mode === "download") {
      const raw = Array.isArray(body.sections) ? body.sections.slice(0, 30) : [];
      for (const s of raw) {
        const a = num(s?.start);
        const b = num(s?.end);
        if (a === null || b === null || a < 0 || b - a < 1) continue;
        if (b - a > 3600) {
          return NextResponse.json({ error: "A section is longer than 60 minutes. Split it up." }, { status: 400 });
        }
        sections.push({ start: a, end: b, title: String(s?.title ?? "").slice(0, 80) });
      }
      if (!sections.length) {
        return NextResponse.json({ error: "Add at least one section where From is before To." }, { status: 400 });
      }
    } else if (!captions && !reframe) {
      return NextResponse.json({ error: "Tick Captions and/or Reframe, otherwise there is nothing to do." }, { status: 400 });
    }

    const font = typeof body.font === "string" && /^[\w ]{1,40}$/.test(body.font) ? body.font : "";
    const language = /^[a-z]{2,3}$|^auto$/.test(String(body.language || "")) ? String(body.language) : "auto";
    const jobId = Math.random().toString(36).substring(2, 10);

    const job = {
      kind: "quick",
      job_id: jobId,
      source,
      mode,
      sections,
      reframe,
      captions,
      title: String(body.title ?? "").slice(0, 80),
      caption_preset: typeof body.preset === "string" && /^\w{2,20}$/.test(body.preset) ? body.preset : "streamer",
      caption_font: font || null,
      language,
      hindi_quality: body.hindi_quality === "best" ? "best" : "fast",
      caption_pos: body.caption_pos === "seam" ? "seam" : "middle",
    };

    // The always-on backend runs these jobs. If it isn't up yet, start it and wait for it.
    if (!(await backendUp())) {
      startBackend();
      for (let i = 0; i < 40 && !(await backendUp(1500)); i++) {
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
    if (!(await sendJobToBackend(job))) {
      return NextResponse.json(
        { error: "The Python backend did not start. Check backend/data/server.log, or run start_windows.bat again." },
        { status: 503 }
      );
    }
    return NextResponse.json({ jobId });
  } catch (error: any) {
    console.error("API quick error:", error);
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}
