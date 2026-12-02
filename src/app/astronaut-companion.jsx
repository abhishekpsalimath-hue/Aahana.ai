"use client";

import { useEffect, useState } from "react";

const greetings = [
  "Hey, explorer! Ready to make something amazing?",
  "Got a big idea? Let's give it a launch.",
  "Need a hand? I'm right here.",
  "Curiosity looks good on you. What's next?",
  "Wheee! Just passing through your galaxy.",
  "Mission control says: your ideas have no limits.",
];

const quickStarts = [
  { label: "Let's brainstorm", prompt: "Help me brainstorm a few bold, original ideas for my next project." },
  { label: "Build something", prompt: "Help me turn my idea into a clear app or website plan, then build it step by step." },
  { label: "Surprise me", prompt: "Give me one surprising, useful idea I can explore today." },
];

const gestures = ["float", "wave", "salute", "bank", "cheer", "spin"];

function samplePlacement(panelOpen = false) {
  const visual = window.visualViewport;
  const viewportWidth = visual?.width || window.innerWidth;
  const viewportHeight = visual?.height || window.innerHeight;
  const offsetLeft = visual?.offsetLeft || 0;
  const offsetTop = visual?.offsetTop || 0;
  const mobile = viewportWidth <= 760;
  const width = mobile
    ? Math.min(88, Math.max(72, viewportWidth * 0.19))
    : Math.min(148, Math.max(112, viewportWidth * 0.095));
  const height = width * (380 / 225);
  const topMin = offsetTop + (mobile ? 76 : 86);
  const bottomReserve = mobile ? 112 : 144;
  const maxLeft = Math.max(offsetLeft + 10, offsetLeft + viewportWidth - width - 12);
  // The panel opens above the astronaut and contains three quick-start
  // actions; reserve the full expanded stack so it stays clear of the composer.
  const panelReserve = panelOpen ? (mobile ? 210 : 250) : 0;
  const maxTop = Math.max(topMin, offsetTop + viewportHeight - height - panelReserve - bottomReserve);
  const visible = viewportHeight - (topMin - offsetTop) - bottomReserve >= Math.min(height, 150);
  // On phones, keep the companion in a predictable lower-right safe area.
  // Random roaming on a narrow viewport can place it over the welcome copy or composer.
  const left = mobile
    ? Math.round(maxLeft)
    : Math.round(offsetLeft + 10 + Math.random() * Math.max(0, maxLeft - offsetLeft - 10));
  const top = mobile
    ? Math.round(Math.max(topMin, offsetTop + viewportHeight - height - panelReserve - bottomReserve))
    : Math.round(topMin + Math.random() * Math.max(0, maxTop - topMin));
  return {
    left,
    top,
    width: Math.round(width),
    visible,
    align: left < offsetLeft + viewportWidth / 2 ? "flex-start" : "flex-end",
  };
}

export default function AstronautCompanion({ variant = "assistant", onPrompt }) {
  const [open, setOpen] = useState(false);
  const [greetingIndex, setGreetingIndex] = useState(0);
  const [gesture, setGesture] = useState("float");
  const [dismissed, setDismissed] = useState(false);
  const [placement, setPlacement] = useState({ left: 12, top: 100, width: 132, visible: true, align: "right" });

  useEffect(() => {
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let timer = null;
    let active = true;

    const updatePlacement = () => {
      if (active) setPlacement(samplePlacement(open));
    };
    const stop = () => {
      if (timer !== null) window.clearTimeout(timer);
      timer = null;
    };
    const schedule = () => {
      stop();
      if (!active || open || dismissed || document.hidden || motion?.matches) return;
      timer = window.setTimeout(() => {
        updatePlacement();
        setGreetingIndex((current) => (current + 1) % greetings.length);
        setGesture(gestures[1 + Math.floor(Math.random() * (gestures.length - 1))]);
        schedule();
      }, 8200 + Math.floor(Math.random() * 3200));
    };
    const onVisibility = () => {
      if (document.hidden) stop();
      else schedule();
    };
    const onMotionChange = () => {
      if (motion?.matches) {
        stop();
        setGesture("float");
      } else {
        schedule();
      }
    };

    updatePlacement();
    schedule();
    window.addEventListener("resize", updatePlacement, { passive: true });
    window.addEventListener("orientationchange", updatePlacement, { passive: true });
    window.visualViewport?.addEventListener("resize", updatePlacement, { passive: true });
    window.visualViewport?.addEventListener("scroll", updatePlacement, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    motion?.addEventListener?.("change", onMotionChange);

    return () => {
      active = false;
      stop();
      window.removeEventListener("resize", updatePlacement);
      window.removeEventListener("orientationchange", updatePlacement);
      window.visualViewport?.removeEventListener("resize", updatePlacement);
      window.visualViewport?.removeEventListener("scroll", updatePlacement);
      document.removeEventListener("visibilitychange", onVisibility);
      motion?.removeEventListener?.("change", onMotionChange);
    };
  }, [open, dismissed]);

  if (dismissed || !placement.visible) {
    return dismissed ? (
      <button className="astronaut-reopen" type="button" onClick={() => setDismissed(false)} aria-label="Bring back your astronaut companion">
        <span aria-hidden="true">✦</span><span>Need a hand?</span>
      </button>
    ) : null;
  }

  function greet() {
    const nextOpen = !open;
    setOpen(nextOpen);
    setGesture(nextOpen ? "wave" : "cheer");
    setGreetingIndex((current) => (current + 1) % greetings.length);
  }

  function launchPrompt(value) {
    onPrompt?.(value);
    setOpen(false);
    setGesture("cheer");
  }

  return (
    <aside
      className={`astronaut-companion astronaut-companion--roaming ${open ? "is-open" : ""} astronaut-companion--${variant}`}
      style={{
        "--astronaut-left": `${placement.left}px`,
        "--astronaut-top": `${placement.top}px`,
        "--astronaut-width": `${placement.width}px`,
        "--astronaut-panel-align": placement.align,
        alignItems: placement.align,
      }}
      aria-label="Aahana astronaut companion"
    >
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
        <button
          className={`astronaut-character gesture-${gesture}`}
          type="button"
          onClick={greet}
          aria-expanded={open}
          aria-label={open ? "Close astronaut companion" : "Play with the astronaut companion"}
        >
          <span className="astronaut-glow" aria-hidden="true" />
          <img src="/astronaut.webp" alt="" width="225" height="380" draggable="false" />
          <span className="astronaut-tap-hint" aria-hidden="true">TAP TO PLAY</span>
        </button>
        <button className="astronaut-hide" type="button" onClick={() => setDismissed(true)} aria-label="Hide astronaut companion">×</button>
      </div>
    </aside>
  );
}
