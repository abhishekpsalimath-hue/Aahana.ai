"use client";

import { useEffect, useId, useState } from "react";
import { getBiiStateLabel, isBiiState } from "./bii-state.mjs";
import styles from "./bii-companion.module.css";
import BiiThreeDArtwork from "./bii-three-d-artwork";

function BiiArtwork() {
  const id = useId().replace(/:/g, "");
  return (
    <svg className={styles.artwork} viewBox="0 0 220 220" role="img" aria-label="Bii, Aahana's luminous intelligence core">
      <defs>
        <radialGradient id={`${id}-core`} cx="34%" cy="25%" r="78%">
          <stop offset="0" stopColor="#fffdfb"/><stop offset=".42" stopColor="#eadcf9"/><stop offset=".78" stopColor="#b994e0"/><stop offset="1" stopColor="#76539e"/>
        </radialGradient>
        <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff0cf"/><stop offset=".5" stopColor="#e7c38e"/><stop offset="1" stopColor="#a97e4e"/>
        </linearGradient>
        <radialGradient id={`${id}-aura`}><stop offset="0" stopColor="#c9a7fa" stopOpacity=".48"/><stop offset="1" stopColor="#a47ad7" stopOpacity="0"/></radialGradient>
        <filter id={`${id}-shadow`} x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="5"/></filter>
      </defs>
      <circle cx="110" cy="110" r="91" fill={`url(#${id}-aura)`} filter={`url(#${id}-shadow)`}/>
      <g fill="none" strokeLinecap="round">
        <ellipse cx="110" cy="110" rx="83" ry="38" stroke={`url(#${id}-gold)`} strokeWidth="2.2" transform="rotate(-31 110 110)"/>
        <ellipse cx="110" cy="110" rx="88" ry="43" stroke="#c7a6ed" strokeWidth="1.5" opacity=".85" transform="rotate(54 110 110)"/>
        <ellipse cx="110" cy="110" rx="72" ry="31" stroke="#fff4df" strokeWidth="1.2" opacity=".72" transform="rotate(82 110 110)"/>
      </g>
      <circle cx="110" cy="110" r="51" fill={`url(#${id}-core)`} stroke="#fff5e8" strokeWidth="2"/>
      <circle cx="110" cy="110" r="35" fill="none" stroke="#fff" strokeOpacity=".52" strokeWidth="1.2"/>
      <path d="M85 101 Q94 73 121 79 Q144 84 146 107" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".7"/>
      <circle cx="110" cy="110" r="10" fill="#fff8ed" opacity=".9"/>
      <circle cx="45" cy="73" r="5" fill={`url(#${id}-gold)`}/>
      <circle cx="177" cy="142" r="4.5" fill="#e5d4fb"/>
      <circle cx="143" cy="34" r="3" fill="#fff2d8"/>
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
        <span className={styles.character} aria-hidden="true"><BiiThreeDArtwork state={safeState} reducedMotion={reducedMotion} fallback={<BiiArtwork />}/></span>
        <span className={styles.name}>Bii</span>
        <span className={styles.status} role="status" aria-live="polite">{status}</span>
      </button>
      {onDismiss ? <button type="button" className={styles.dismiss} onClick={onDismiss} aria-label="Hide Bii">×</button> : null}
    </section>
  );
}
