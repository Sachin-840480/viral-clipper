"use client";

import React from "react";

// Shared by the home page and the Quick Edit page, so both always offer the same looks.
export const STYLES = [
  { id: "streamer", label: "🎮 Streamer", desc: "Yellow 1-3 words, pop" },
  { id: "hormozi", label: "🔥 Hormozi", desc: "Yellow active word + reveal" },
  { id: "beast", label: "💥 Beast", desc: "One huge word, colour cycle" },
  { id: "neon", label: "⚡ Neon", desc: "Glowing lime outline" },
  { id: "boxed", label: "⬛ Boxed", desc: "White on black box" },
  { id: "karaoke", label: "🎤 Karaoke", desc: "Words fill as spoken" },
  { id: "fire", label: "🔥 Fire", desc: "Gold + red outline" },
  { id: "meme", label: "😂 Meme", desc: "Comic font, 3D shadow" },
  { id: "clean", label: "✨ Clean", desc: "Minimal soft shadow" },
];

export const FONTS = [
  { id: "", label: "Style default", css: "inherit" },
  { id: "Arial Black", label: "Arial Black", css: "'Arial Black', sans-serif" },
  { id: "Impact", label: "Impact", css: "Impact, sans-serif" },
  { id: "Segoe UI Black", label: "Segoe UI Black", css: "'Segoe UI Black', sans-serif" },
  { id: "Comic Sans MS", label: "Comic Sans", css: "'Comic Sans MS', cursive" },
  { id: "Bahnschrift", label: "Bahnschrift", css: "Bahnschrift, sans-serif" },
  { id: "Franklin Gothic Medium", label: "Franklin Gothic", css: "'Franklin Gothic Medium', sans-serif" },
  { id: "Verdana", label: "Verdana", css: "Verdana, sans-serif" },
];

interface Props {
  /** Show the caption style + font pickers (only when captions are on). */
  showLook: boolean;
  preset: string;
  onPreset: (v: string) => void;
  font: string;
  onFont: (v: string) => void;
  language: string;
  onLanguage: (v: string) => void;
  hindiQuality: "fast" | "best";
  onHindiQuality: (v: "fast" | "best") => void;
}

export function CaptionOptions({
  showLook, preset, onPreset, font, onFont, language, onLanguage, hindiQuality, onHindiQuality,
}: Props) {
  return (
    <>
      {showLook && (
        <>
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Caption style</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {STYLES.map((p) => (
                <button
                  type="button"
                  key={p.id}
                  onClick={() => onPreset(p.id)}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    preset === p.id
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

          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Caption font</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {FONTS.map((f) => (
                <button
                  type="button"
                  key={f.label}
                  onClick={() => onFont(f.id)}
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    font === f.id
                      ? "border-indigo-500 bg-indigo-500/15 ring-1 ring-indigo-500/50"
                      : "border-zinc-800/80 bg-zinc-950/40 hover:border-zinc-700"
                  }`}
                >
                  <div className="text-sm text-yellow-300 truncate" style={{ fontFamily: f.css, fontWeight: 800 }}>
                    BHAI KYA SCENE
                  </div>
                  <div className="text-[10px] text-zinc-400 mt-0.5">{f.label}</div>
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      <div className="space-y-2">
        <label htmlFor="language" className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          Video language
        </label>
        <select
          id="language"
          value={language}
          onChange={(e) => onLanguage(e.target.value)}
          className="w-full p-2.5 rounded-xl border border-zinc-800/80 bg-zinc-950/40 text-sm text-zinc-200"
        >
          <option value="auto">Auto-detect (Hinglish or English)</option>
          <option value="hi">Hindi / Hinglish (captions in English letters)</option>
          <option value="en">English</option>
          <option value="mr">Marathi (मराठी)</option>
          <option value="bn">Bengali (বাংলা)</option>
          <option value="pa">Punjabi (ਪੰਜਾਬੀ)</option>
          <option value="gu">Gujarati (ગુજરાતી)</option>
          <option value="ta">Tamil (தமிழ்)</option>
          <option value="te">Telugu (తెలుగు)</option>
          <option value="kn">Kannada (ಕನ್ನಡ)</option>
          <option value="ml">Malayalam (മലയാളം)</option>
          <option value="ur">Urdu (اردو)</option>
        </select>
      </div>

      {language !== "en" && (
        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Hindi / Hinglish caption quality
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { id: "fast" as const, label: "⚡ Fast", desc: "Quick results, good captions" },
              { id: "best" as const, label: "🎯 Best", desc: "Most accurate Hindi, ~4x slower transcription" },
            ].map((q) => (
              <button
                type="button"
                key={q.id}
                onClick={() => onHindiQuality(q.id)}
                className={`p-3 rounded-xl border text-left transition-all ${
                  hindiQuality === q.id
                    ? "border-indigo-500 bg-indigo-500/15 ring-1 ring-indigo-500/50"
                    : "border-zinc-800/80 bg-zinc-950/40 hover:border-zinc-700"
                }`}
              >
                <div className="text-xs font-bold text-zinc-200">{q.label}</div>
                <div className="text-[10px] text-zinc-400 mt-0.5">{q.desc}</div>
              </button>
            ))}
          </div>
          <p className="text-[10px] text-zinc-500">English videos always use the fast mode, which is already accurate.</p>
        </div>
      )}
    </>
  );
}
