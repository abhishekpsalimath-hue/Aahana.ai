"use client";

import { useEffect, useState } from "react";

const greetings = [
  "Hey, explorer! Ready to make something amazing?",
  "Got a big idea? Let's give it a launch.",
  "Need a hand? I'm right here.",
  "Curiosity looks good on you. What's next?",
];

const quickStarts = [
  { label: "Let's brainstorm", prompt: "Help me brainstorm a few bold, original ideas for my next project." },
  { label: "Build something", prompt: "Help me turn my idea into a clear app or website plan, then build it step by step." },
  { label: "Surprise me", prompt: "Give me one surprising, useful idea I can explore today." },
];

export default function AstronautCompanion({ variant = "assistant", onPrompt }) {
  const [open, setOpen] = useState(false);
  const [greetingIndex, setGreetingIndex] = useState(0);
  const [gesture, setGesture] = useState("float");
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (open || dismissed) return undefined;
    const timer = window.setInterval(() => {
      setGreetingIndex((current) => (current + 1) % greetings.length);
      setGesture("wave");
      window.setTimeout(() => setGesture("float"), 1300);
    }, 10500);
    return () => window.clearInterval(timer);
  }, [open, dismissed]);

  if (dismissed) {
    return (
      <button className="astronaut-reopen" type="button" onClick={() => setDismissed(false)} aria-label="Bring back your astronaut companion">
        <span aria-hidden="true">✦</span><span>Need a hand?</span>
      </button>
    );
  }

  function greet() {
    setOpen((current) => !current);
    setGesture("wave");
    setGreetingIndex((current) => (current + 1) % greetings.length);
  }

  function launchPrompt(value) {
    onPrompt?.(value);
    setOpen(false);
    setGesture("cheer");
  }

  return (
    <aside className={`astronaut-companion ${open ? "is-open" : ""} ${variant === "assistant" ? "is-assistant" : ""}`} aria-label="Aahana astronaut companion">
      {open && (
        <div className="astronaut-panel">
          <div className="astronaut-panel-top">
            <span className="astronaut-online"><i /> YOUR SPACE BUDDY</span>
            <button type="button" className="astronaut-dismiss" onClick={() => setOpen(false)} aria-label="Close astronaut panel">×</button>
          </div>
          <p className="astronaut-message">I'm orbiting right here. What shall we explore?</p>
          <div className="astronaut-quickstarts">
            {quickStarts.map((item) => (
              <button key={item.label} type="button" onClick={() => launchPrompt(item.prompt)}>{item.label}<span aria-hidden="true">↗</span></button>
            ))}
          </div>
          <p className="astronaut-panel-foot">Tap a suggestion to send it to your workspace.</p>
        </div>
      )}
      <div className="astronaut-stage">
        <div className="astronaut-speech" aria-live="polite">{open ? "Mission control is yours!" : greetings[greetingIndex]}</div>
        <button className={`astronaut-character gesture-${gesture}`} type="button" onClick={greet} aria-expanded={open} aria-label={open ? "Close astronaut companion" : "Talk to your astronaut companion"}>
          <span className="astronaut-glow" aria-hidden="true" />
          <img src="/astronaut.webp" alt="" draggable="false" />
          <span className="astronaut-tap-hint" aria-hidden="true">TAP TO PLAY</span>
        </button>
        <button className="astronaut-hide" type="button" onClick={() => setDismissed(true)} aria-label="Hide astronaut companion">×</button>
      </div>
    </aside>
  );
}
