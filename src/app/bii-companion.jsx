"use client";

import { useState } from "react";
import styles from "./bii-companion.module.css";

const STATE_COPY = {
  ready: "Here with you",
  listening: "Listening",
  thinking: "Thinking",
  speaking: "Speaking",
};

export default function BiiCompanion({ busy = false, listening = false, speaking = false, onPrompt }) {
  const [open, setOpen] = useState(false);
  const state = listening ? "listening" : speaking ? "speaking" : busy ? "thinking" : "ready";

  function startPrompt(value) {
    setOpen(false);
    onPrompt?.(value);
  }

  return (
    <aside className={styles.root} aria-label="Bii companion">
      {open && (
        <section className={styles.panel} aria-label="Bii quick actions">
          <div className={styles.panelTop}>
            <div><span className={styles.eyebrow}>YOUR LITTLE THINKING PARTNER</span><h2>Hey, I’m Bii.</h2></div>
            <button className={styles.close} type="button" onClick={() => setOpen(false)} aria-label="Close Bii">×</button>
          </div>
          <p>{state === "thinking" ? "I’m following along while Aahana works." : state === "listening" ? "I’m listening. Take your time." : "Want to explore an idea together?"}</p>
          <button className={styles.action} type="button" onClick={() => startPrompt("Help me explore this idea with a few thoughtful questions.")}>Explore an idea <span>↗</span></button>
          <button className={styles.action} type="button" onClick={() => startPrompt("Help me break my next task into clear, manageable steps.")}>Plan my next step <span>↗</span></button>
        </section>
      )}
      <button className={styles.trigger} type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)} aria-label={open ? "Close Bii companion" : "Open Bii companion"}>
        <span className={styles.halo} />
        <svg className={styles.bee} viewBox="0 0 96 88" role="img" aria-label="Bii the bee">
          <ellipse cx="35" cy="23" rx="17" ry="12" transform="rotate(-28 35 23)" fill="#d9d1ee" fillOpacity=".82" />
          <ellipse cx="61" cy="21" rx="17" ry="12" transform="rotate(28 61 21)" fill="#e8e1f5" fillOpacity=".88" />
          <path d="M23 48c0-18 11-29 25-29s25 11 25 29-11 29-25 29S23 66 23 48Z" fill="#d8a85c" stroke="#5d4a37" strokeWidth="2.4" />
          <path d="M31 26c-5 10-6 33 0 44M47 20c-3 16-3 35 0 56M63 26c5 10 6 33 0 44" fill="none" stroke="#493b35" strokeWidth="7" strokeLinecap="round" />
          <path d="M42 75 36 84M54 75l7 9" stroke="#5d4a37" strokeWidth="3" strokeLinecap="round" />
          <path d="M38 44c2-3 5-3 7 0M52 44c2-3 5-3 7 0" fill="none" stroke="#332b32" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M43 54c3 4 8 4 11 0" fill="none" stroke="#5b3d38" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M43 18 39 10M53 18l5-8" stroke="#5d4a37" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="38" cy="52" r="3" fill="#d98983" fillOpacity=".55" /><circle cx="60" cy="52" r="3" fill="#d98983" fillOpacity=".55" />
        </svg>
        <span className={styles.status} data-state={state} />
      </button>
      <span className={styles.caption}>Bii · {STATE_COPY[state]}</span>
    </aside>
  );
}
