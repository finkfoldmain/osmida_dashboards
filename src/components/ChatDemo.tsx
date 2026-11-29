"use client";
import { useEffect, useState } from "react";
import { CheckCheck, MessageCircle } from "lucide-react";

type Msg = { from: "lead" | "ai"; text: string };
const script: Msg[] = [
  { from: "lead", text: "Hi, I saw your 3BHK ad. Is it available?" },
  { from: "ai", text: "Hello! Yes, 3BHK units are open. What's your budget range?" },
  { from: "lead", text: "Around 85L to 1 Cr." },
  { from: "ai", text: "Great fit. Lead scored HOT 🔥 — want to visit the site this Saturday?" },
  { from: "lead", text: "Saturday 11 AM works." },
  { from: "ai", text: "Booked ✅ Site visit Sat 11:00 AM. Builder team notified." },
];

export default function ChatDemo() {
  const [n, setN] = useState(1);

  useEffect(() => {
    const t = setTimeout(
      () => setN((v) => (v >= script.length ? 1 : v + 1)),
      n >= script.length ? 3500 : 1900
    );
    return () => clearTimeout(t);
  }, [n]);

  const next = script[n];

  return (
    <div className="mx-auto w-full max-w-sm rounded-3xl border border-white/10 bg-[#0b3532]/90 p-4 shadow-2xl backdrop-blur">
      <div className="mb-3 flex items-center gap-2 border-b border-white/10 pb-3">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-emerald-500/20 text-emerald-300">
          <MessageCircle size={18} />
        </span>
        <div>
          <p className="text-sm font-semibold text-white">Osmida Real Estate AI</p>
          <p className="flex items-center gap-1.5 text-xs text-emerald-300">
            <span className="live-dot h-2 w-2 rounded-full bg-emerald-400" />
            online 24/7
          </p>
        </div>
      </div>
      <div className="flex h-72 flex-col justify-end gap-2 overflow-hidden">
        {script
          .slice(0, n)
          .slice(-4)
          .map((m, i) => (
            <div
              key={`${n}-${i}`}
              className={`animate-pop max-w-[85%] rounded-2xl px-3 py-2 text-sm text-white ${
                m.from === "ai" ? "self-start bg-[#0f4a46]" : "self-end bg-emerald-600/80"
              }`}
            >
              {m.text}
              {m.from === "lead" && <CheckCheck size={12} className="ml-1 inline text-sky-200" />}
            </div>
          ))}
        {next && next.from === "ai" && (
          <div className="typing self-start rounded-2xl bg-[#0f4a46] px-3 py-3">
            <span />
            <span />
            <span />
          </div>
        )}
      </div>
    </div>
  );
}
