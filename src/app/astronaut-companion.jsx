"use client";

import { useEffect, useState } from "react";
import { ASTRONAUT_MOVE_INTERVAL_MS, getAstronautPlacement } from "./astronaut-placement.mjs";

const moments = [
  { action: "drift" },
  { action: "wave" },
  { action: "salute" },
  { action: "bank" },
  { action: "rise" },
  { action: "glide" },
];

export default function AstronautCompanion({ variant = "assistant" }) {
  const [moment, setMoment] = useState(0);
  const [position, setPosition] = useState(null);

  useEffect(() => {
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const mobileQuery = window.matchMedia?.("(max-width: 760px)");
    let timer = null;

    // Android Chrome's visual viewport can change height independently of the
    // layout viewport as browser chrome expands/collapses or the keyboard opens.
    // Use the visible viewport for placement so the portrait never drifts under
    // the composer, footer, or browser controls.
    const viewport = () => {
      const visual = window.visualViewport;
      return {
        width: visual?.width || window.innerWidth,
        height: visual?.height || window.innerHeight,
        offsetTop: visual?.offsetTop || 0,
      };
    };

    const randomPosition = () => {
      const view = viewport();
      const placement = getAstronautPlacement({
        viewportWidth: view.width,
        viewportHeight: view.height,
        offsetTop: view.offsetTop,
        mobile: mobileQuery?.matches === true,
      });
      return { left: placement.left, top: placement.top, width: placement.width, visible: placement.visible };
    };

    const move = () => {
      setPosition(randomPosition());
      setMoment((current) => (
        current + 1 + Math.floor(Math.random() * (moments.length - 1))
      ) % moments.length);
    };
    const stop = () => {
      if (timer !== null) window.clearInterval(timer);
      timer = null;
    };
    const start = () => {
      if (timer !== null || document.hidden || motion?.matches) return;
      timer = window.setInterval(move, ASTRONAUT_MOVE_INTERVAL_MS);
    };
    const handleVisibility = () => {
      if (document.hidden) stop();
      else start();
    };
    const handleMotionPreference = () => {
      if (motion?.matches) stop();
      else start();
    };
    const handleViewportChange = () => setPosition(randomPosition());

    setPosition(randomPosition());
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("resize", handleViewportChange, { passive: true });
    window.visualViewport?.addEventListener("resize", handleViewportChange, { passive: true });
    window.visualViewport?.addEventListener("scroll", handleViewportChange, { passive: true });
    mobileQuery?.addEventListener?.("change", handleViewportChange);
    motion?.addEventListener?.("change", handleMotionPreference);
    start();

    return () => {
      stop();
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("resize", handleViewportChange);
      window.visualViewport?.removeEventListener("resize", handleViewportChange);
      window.visualViewport?.removeEventListener("scroll", handleViewportChange);
      mobileQuery?.removeEventListener?.("change", handleViewportChange);
      motion?.removeEventListener?.("change", handleMotionPreference);
    };
  }, []);

  const current = moments[moment];
  return (
    <aside className={`astronaut-companion astronaut-companion--${variant} astronaut-action--${current.action}`} aria-label="Aahana astronaut companion" style={position ? { left: `${position.left}px`, top: `${position.top}px`, width: `${position.width}px`, visibility: position.visible ? "visible" : "hidden" } : { visibility: "hidden" }}>
      <img
        className="astronaut-companion__image"
        src="/astronaut-transparent.svg"
        alt="Aahana's astronaut companion"
        width="225"
        height="380"
        draggable="false"
        fetchPriority="high"
      />
    </aside>
  );
}
