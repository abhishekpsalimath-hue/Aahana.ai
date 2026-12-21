"use client";

import { useEffect, useId, useState } from "react";
import { getBiiStateLabel, isBiiState } from "./bii-state.mjs";
import styles from "./bii-companion.module.css";
import BiiThreeDArtwork from "./bii-three-d-artwork";

const expressions = {
  idle: { eyes: "open", smile: "soft" },
  wake: { eyes: "happy", smile: "wide" },
  listening: { eyes: "open", smile: "soft" },
  thinking: { eyes: "thinking", smile: "soft" },
  researching: { eyes: "thinking", smile: "soft" },
  creating: { eyes: "happy", smile: "wide" },
  executing: { eyes: "focused", smile: "soft" },
  success: { eyes: "happy", smile: "wide" },
  recovery: { eyes: "open", smile: "soft" },
  rest: { eyes: "closed", smile: "soft" },
};

function BiiArtwork({ state }) {
  const gradientId = useId().replace(/:/g, "");
  const pearlId = gradientId + "-pearl";
  const glassId = gradientId + "-glass";
  const violetId = gradientId + "-violet";
  const goldId = gradientId + "-gold";
  const glowId = gradientId + "-glow";
  return (
    <svg className={styles.artwork} viewBox="0 0 220 220" role="img" aria-label={"Bii, Aahana's sculptural intelligence companion, " + state}>
      <defs>
        <linearGradient id={pearlId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fffaff"/><stop offset=".55" stopColor="#f3efff"/><stop offset="1" stopColor="#c9b6e8"/>
        </linearGradient>
        <linearGradient id={glassId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fffaff" stopOpacity=".92"/><stop offset=".55" stopColor="#cdb5eb" stopOpacity=".58"/><stop offset="1" stopColor="#8f5cff" stopOpacity=".18"/>
        </linearGradient>
        <linearGradient id={violetId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#cdb5eb"/><stop offset="1" stopColor="#8f5cff"/>
        </linearGradient>
        <linearGradient id={goldId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff0ce"/><stop offset="1" stopColor="#c99e62"/>
        </linearGradient>
        <filter id={glowId} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="5" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>
      <g fill="none" stroke={"url(#" + goldId + ")"} strokeWidth="1.7" opacity=".92">
        <ellipse cx="110" cy="110" rx="82" ry="43" transform="rotate(-31 110 110)"/>
        <ellipse cx="110" cy="110" rx="78" ry="48" transform="rotate(58 110 110)" stroke="#a98bd0" strokeWidth="1.2"/>
      </g>
      <g fill={"url(#" + glassId + ")"} stroke="#d8c6ef" strokeWidth="1.5">
        <path d="M110 102 C82 77 75 42 108 22 C139 47 137 78 110 102Z"/>
        <path d="M110 102 C137 76 172 73 192 105 C165 135 136 130 110 102Z" opacity=".86"/>
        <path d="M110 102 C136 131 133 165 109 195 C78 168 83 135 110 102Z" opacity=".78"/>
      </g>
      <g fill="none" stroke="#fffaff" strokeWidth="1" opacity=".72">
        <path d="M110 27 Q119 62 110 101"/><path d="M187 106 Q150 115 112 103"/><path d="M109 190 Q102 149 109 104"/>
      </g>
      <path d="M110 62 L151 91 L137 143 L84 151 L65 103Z" fill={"url(#" + pearlId + ")"} stroke="#fffaff" strokeWidth="2"/>
      <path d="M110 73 L139 96 L130 133 L91 139 L77 105Z" fill={"url(#" + violetId + ")"} opacity=".18"/>
      <circle cx="110" cy="108" r="17" fill={"url(#" + violetId + ")"} filter={"url(#" + glowId + ")"}/>
      <circle cx="110" cy="108" r="8" fill="#fffaff" opacity=".92"/>
      <circle cx="110" cy="108" r="29" fill="none" stroke={"url(#" + goldId + ")"} strokeWidth="1.6" opacity=".9"/>
      <circle cx="166" cy="67" r="4.5" fill={"url(#" + goldId + ")"}/>
      <circle cx="54" cy="149" r="3.5" fill="#cdb5eb"/>
    </svg>
  );
}

export default function BiiCompanion({ state = "idle", label, compact = false, onActivate, onDismiss }) {
  const safeState = isBiiState(state) ? state : "idle";
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener?.("change", update);
    return () => media.removeEventListener?.("change", update);
  }, []);
  const status = label || getBiiStateLabel(safeState);
  return (
    <section className={`${styles.root} ${compact ? styles.compact : ""} ${reducedMotion ? styles.reducedMotion : ""}`} data-bii-state={safeState} aria-label="Bii AI companion">
      <button type="button" className={styles.companion} onClick={onActivate} aria-label={`Bii, ${status}. Open assistant`}>
        <span className={styles.aura} aria-hidden="true" />
        <span className={styles.character} aria-hidden="true"><BiiThreeDArtwork state={safeState} reducedMotion={reducedMotion} fallback={<BiiArtwork state={safeState} />}/></span>
        <span className={styles.name}>Bii</span>
        <span className={styles.status} role="status" aria-live="polite">{status}</span>
      </button>
      {onDismiss ? <button type="button" className={styles.dismiss} onClick={onDismiss} aria-label="Hide Bii">×</button> : null}
    </section>
  );
}
