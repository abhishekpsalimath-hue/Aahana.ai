"use client";

import { useEffect, useState } from "react";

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

    // Match the rendered CSS width, then calculate the full portrait height.
    const dimensions = () => {
      const { width: viewportWidth } = viewport();
      const mobile = mobileQuery?.matches === true;
      const width = mobile ? 68 : Math.min(112, Math.max(88, viewportWidth * 0.08));
      return { width, height: width * (1536 / 857), mobile };
    };

    const randomPosition = () => {
      const view = viewport();
      const { width, height, mobile } = dimensions();
      const sideInset = 10;
      const minTop = view.offsetTop + (mobile ? 76 : 84);
      const bottomReserve = mobile ? 108 : 144;
      const maxLeft = Math.max(sideInset, view.width - width - sideInset);
      const maxTop = Math.max(minTop, view.offsetTop + view.height - height - bottomReserve);
      return {
        left: Math.round(sideInset + Math.random() * Math.max(0, maxLeft - sideInset)),
        top: Math.round(minTop + Math.random() * Math.max(0, maxTop - minTop)),
      };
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
      timer = window.setInterval(move, 7600);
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
    <aside className={`astronaut-companion astronaut-companion--${variant} astronaut-action--${current.action}`} aria-label="Aahana astronaut companion" style={position ? { left: `${position.left}px`, top: `${position.top}px`, visibility: "visible" } : { visibility: "hidden" }}>
      <img
        className="astronaut-companion__image"
        src="/astronaut.webp"
        alt="Aahana's astronaut companion"
        width="857"
        height="1536"
        draggable="false"
        fetchPriority="high"
      />
    </aside>
  );
}
