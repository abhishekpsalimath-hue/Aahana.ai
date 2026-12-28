"use client";

import { useState } from "react";
import BiiCompanion from "@/components/bii/bii-companion";
import { BII_STATES } from "@/components/bii/bii-state.mjs";
import { getBiiMotionProfile } from "@/components/bii/bii-motion.mjs";

const descriptions = {
  idle: "A calm, available presence.",
  wake: "A brief arrival animation.",
  listening: "Attentive and steady while the user speaks.",
  thinking: "A quiet orbit for reasoning.",
  researching: "An exploratory arc for research activity.",
  creating: "A creative spiral for generation activity.",
  executing: "Forward movement for an authorized action.",
  success: "A restrained completion response.",
  recovery: "A calm recovery state when something needs attention.",
  rest: "Wings folded; companion minimized.",
};

export default function BiiPreviewPage() {
  const [state, setState] = useState("idle");
  const [reducedMotion, setReducedMotion] = useState(false);
  const profile = getBiiMotionProfile(state, { reducedMotion });

  return (
    <main className="min-h-screen bg-[#090713] px-5 py-12 text-[#f3efff]">
      <div className="mx-auto flex max-w-4xl flex-col items-center gap-8">
        <div className="text-center">
          <p className="text-xs uppercase tracking-[0.35em] text-[#e8c98b]">Aahana AI · Companion preview</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight">Meet Bii</h1>
          <p className="mt-3 max-w-xl text-sm text-[#c8bddf]">
            Astronaut explores the Aahana universe. Bii is the intelligence companion.
            This isolated preview demonstrates the character foundation and its state language.
          </p>
        </div>

        <section className="flex min-h-[260px] w-full items-center justify-center rounded-[2rem] border border-white/10 bg-[radial-gradient(ellipse_at_center,rgba(143,92,255,.18),transparent_65%)]">
          <BiiCompanion
            state={state}
            label={`Preview · ${state}`}
            onActivate={() => setState("listening")}
            onDismiss={() => setState("rest")}
          />
        </section>

        <section className="w-full rounded-2xl border border-white/10 bg-white/[0.035] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium">Interaction states</p>
              <p className="mt-1 text-xs text-[#a99dbf]">Demo controls only — no real task is being executed.</p>
            </div>
            <label className="flex items-center gap-2 text-xs text-[#d8c9f3]">
              <input type="checkbox" checked={reducedMotion} onChange={(event) => setReducedMotion(event.target.checked)} />
              Reduced motion
            </label>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {BII_STATES.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setState(item)}
                aria-pressed={state === item}
                className={`rounded-full border px-3 py-2 text-xs capitalize transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e8c98b] ${state === item ? "border-[#e8c98b] bg-[#8f5cff]/25 text-white" : "border-white/15 text-[#d8c9f3] hover:border-white/35"}`}
              >
                {item}
              </button>
            ))}
          </div>
          <div className="mt-5 grid gap-3 border-t border-white/10 pt-4 sm:grid-cols-2">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[#9d8fb9]">Current profile</p>
              <p className="mt-1 text-sm capitalize">{profile.movement.replaceAll("-", " ")} · {profile.expression}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[#9d8fb9]">Character direction</p>
              <p className="mt-1 text-sm">{descriptions[state]}</p>
            </div>
          </div>
        </section>

        <p className="max-w-2xl text-center text-xs leading-6 text-[#8f849f]">
          Prototype only. This preview renders the current procedural Three.js 3D Bii model, with a 2D SVG fallback. The character direction is not founder-approved, and the preview is not a production release or proof of live voice/task execution. No Astronaut or Student Mode surfaces are changed by this preview.
        </p>
      </div>
    </main>
  );
}
