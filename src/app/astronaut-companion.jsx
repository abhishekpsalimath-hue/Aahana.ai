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
    ? Math.min(64, Math.max(52, viewportWidth * 0.14))
    : Math.min(148, Math.max(112, viewportWidth * 0.095));
  const height = width * (380 / 225);
  const topMin = offsetTop + (mobile ? 76 : 86);
  const bottomReserve = mobile ? 24 : 144;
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
    ? Math.round(topMin + 4)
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
  const [astronautImageSrc, setAstronautImageSrc] = useState("/astronaut.webp");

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

  // The supplied WebP has an opaque white matte. Build a genuine alpha cutout
  // in-browser by flood-filling only near-white pixels connected to the image edge.
  // Enclosed white suit panels remain intact because they are not edge-connected.
  useEffect(() => {
    let cancelled = false;
    const source = new Image();
    source.decoding = "async";
    source.onload = () => {
      if (cancelled) return;
      try {
        const canvas = document.createElement("canvas");
        canvas.width = source.naturalWidth;
        canvas.height = source.naturalHeight;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context || !canvas.width || !canvas.height) return;
        context.drawImage(source, 0, 0);
        const frame = context.getImageData(0, 0, canvas.width, canvas.height);
        const pixels = frame.data;
        const width = canvas.width;
        const height = canvas.height;
        const total = width * height;
        const background = new Uint8Array(total);
        const queue = new Int32Array(total);
        let head = 0;
        let tail = 0;
        const isMatte = (index) => {
          const offset = index * 4;
          const red = pixels[offset];
          const green = pixels[offset + 1];
          const blue = pixels[offset + 2];
          return red >= 228 && green >= 228 && blue >= 228 &&
            Math.max(red, green, blue) - Math.min(red, green, blue) <= 30;
        };
        const seed = (index) => {
          if (!background[index] && isMatte(index)) {
            background[index] = 1;
            queue[tail++] = index;
          }
        };
        for (let x = 0; x < width; x++) {
          seed(x);
          seed((height - 1) * width + x);
        }
        for (let y = 1; y < height - 1; y++) {
          seed(y * width);
          seed(y * width + width - 1);
        }
        while (head < tail) {
          const index = queue[head++];
          const x = index % width;
          const y = (index / width) | 0;
          if (x > 0) seed(index - 1);
          if (x + 1 < width) seed(index + 1);
          if (y > 0) seed(index - width);
          if (y + 1 < height) seed(index + width);
        }
        // Remove the pale fringe left by anti-aliased pixels blended against
        // the original white matte. Only edge-connected pixels are transparent;
        // this softens the one-pixel contour without whitening or cutting suit panels.
        const touchesBackground = (index) => {
          const x = index % width;
          const y = (index / width) | 0;
          return (x > 0 && background[index - 1]) ||
            (x + 1 < width && background[index + 1]) ||
            (y > 0 && background[index - width]) ||
            (y + 1 < height && background[index + width]);
        };
        for (let index = 0; index < total; index++) {
          const offset = index * 4;
          if (background[index]) {
            pixels[offset + 3] = 0;
            continue;
          }
          if (!touchesBackground(index)) continue;
          const red = pixels[offset];
          const green = pixels[offset + 1];
          const blue = pixels[offset + 2];
          const brightest = Math.max(red, green, blue);
          const darkest = Math.min(red, green, blue);
          const chroma = brightest - darkest;
          const luminance = (red + green + blue) / 3;
          if (luminance > 190 && chroma < 38) {
            const matteCoverage = Math.max(0, Math.min(1, (luminance - 190) / 65));
            pixels[offset + 3] = Math.round(pixels[offset + 3] * (1 - matteCoverage));
          }
        }
        context.putImageData(frame, 0, 0);
        const transparentPng = canvas.toDataURL("image/png");
        if (!cancelled && transparentPng.startsWith("data:image/png")) {
          setAstronautImageSrc(transparentPng);
        }
      } catch {
        // Keep the original artwork visible if a browser blocks canvas processing.
      }
    };
    source.src = "/astronaut.webp";
    return () => {
      cancelled = true;
      source.onload = null;
    };
  }, []);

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
          <img src={astronautImageSrc} alt="" width="225" height="380" draggable="false" />
          <span className="astronaut-tap-hint" aria-hidden="true">TAP TO PLAY</span>
        </button>
        <button className="astronaut-hide" type="button" onClick={() => setDismissed(true)} aria-label="Hide astronaut companion">×</button>
      </div>
    </aside>
  );
}
