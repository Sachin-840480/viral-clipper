import type { Metadata } from "next";
import { QueryProvider } from "@/components/QueryProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Viral Clipper — AI 9:16 Shorts Generator",
  description: "Extract viral moments from 1h+ videos, reframe to 9:16 portrait, and burn animated captions.",
};

const SOCIALS = [
  {
    name: "YouTube",
    handle: "@indianpc8602",
    href: "https://www.youtube.com/@indianpc8602",
    hover: "hover:text-red-500 hover:border-red-500/40",
    icon: (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor" aria-hidden="true">
        <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.2 3.6-6.2 3.6Z" />
      </svg>
    ),
  },
  {
    name: "Instagram",
    handle: "@sachin_840480",
    href: "https://www.instagram.com/sachin_840480/",
    hover: "hover:text-pink-500 hover:border-pink-500/40",
    icon: (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    name: "GitHub",
    handle: "Sachin-840480",
    href: "https://github.com/Sachin-840480",
    hover: "hover:text-white hover:border-zinc-600",
    icon: (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor" aria-hidden="true">
        <path d="M12 .7a11.3 11.3 0 0 0-3.57 22c.57.1.78-.25.78-.55v-2.1c-3.18.69-3.85-1.35-3.85-1.35-.52-1.32-1.27-1.67-1.27-1.67-1.04-.71.08-.69.08-.69 1.15.08 1.75 1.18 1.75 1.18 1.02 1.75 2.68 1.24 3.33.95.1-.74.4-1.24.72-1.53-2.54-.29-5.21-1.27-5.21-5.66 0-1.25.44-2.27 1.17-3.07-.12-.29-.51-1.45.11-3.02 0 0 .96-.31 3.14 1.17A10.9 10.9 0 0 1 12 6.02c.97 0 1.93.13 2.84.38 2.18-1.48 3.14-1.17 3.14-1.17.62 1.57.23 2.73.11 3.02.73.8 1.17 1.82 1.17 3.07 0 4.4-2.68 5.37-5.23 5.65.41.36.78 1.06.78 2.13v3.16c0 .3.2.66.79.55A11.3 11.3 0 0 0 12 .7Z" />
      </svg>
    ),
  },
];

function SocialLinks({ showLabels = false }: { showLabels?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      {SOCIALS.map((s) => (
        <a
          key={s.name}
          href={s.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${s.name} ${s.handle}`}
          title={`${s.name} ${s.handle}`}
          className={`flex items-center gap-1.5 text-zinc-400 border border-zinc-800 rounded-full bg-zinc-900/50 transition-colors ${s.hover} ${
            showLabels ? "px-3 py-1.5 text-xs" : "w-8 h-8 justify-center"
          }`}
        >
          {s.icon}
          {showLabels && <span>{s.handle}</span>}
        </a>
      ))}
    </div>
  );
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen antialiased bg-[#09090b] text-zinc-100 selection:bg-indigo-500/30 selection:text-indigo-200">
        <QueryProvider>
          <div className="relative min-h-screen flex flex-col justify-between">
            {/* Ambient Background Glow */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[350px] bg-gradient-to-b from-indigo-600/20 via-purple-600/10 to-transparent blur-[120px] pointer-events-none -z-10" />
            
            <header className="border-b border-zinc-800/60 backdrop-blur-sm sticky top-0 z-50 bg-[#09090b]/80">
              <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
                <a href="/" className="flex items-center gap-2 font-bold text-xl tracking-tight">
                  <span className="w-8 h-8 rounded-lg bg-gradient-to-tr from-indigo-500 to-purple-500 flex items-center justify-center text-white shadow-lg shadow-indigo-500/25">⚡</span>
                  <span>Viral<span className="text-indigo-400">Clipper</span></span>
                </a>
                <div className="flex items-center gap-2">
                  <a
                    href="/quick"
                    className="text-xs font-semibold text-zinc-300 hover:text-white border border-indigo-500/30 hover:border-indigo-500/60 bg-indigo-500/10 px-3 py-1.5 rounded-full transition-colors"
                  >
                    ✂ Quick Edit
                  </a>
                  <SocialLinks />
                  <div className="hidden sm:block text-xs text-zinc-400 font-medium border border-zinc-800 px-3 py-1.5 rounded-full bg-zinc-900/50">
                    9:16 Shorts & Reels AI
                  </div>
                </div>
              </div>
            </header>

            <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10">
              {children}
            </main>

            <footer className="border-t border-zinc-900 py-6 text-xs text-zinc-600 flex flex-col items-center gap-3">
              <SocialLinks showLabels />
              <span>Personal AI Viral Clipper by Sachin</span>
            </footer>
          </div>
        </QueryProvider>
      </body>
    </html>
  );
}
