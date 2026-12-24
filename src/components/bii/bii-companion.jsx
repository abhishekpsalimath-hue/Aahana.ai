"use client";

import { useEffect, useId, useState } from "react";
import { getBiiStateLabel, isBiiState } from "./bii-state.mjs";
import styles from "./bii-companion.module.css";
import BiiThreeDArtwork from "./bii-three-d-artwork";

function BiiArtwork() {
  const id = useId().replace(/:/g, "");
  return (
    <svg className={styles.artwork} viewBox="0 0 220 220" role="img" aria-label="Bii, Aahana's bee companion">
      <defs>
        <radialGradient id={`${id}-body`} cx="34%" cy="25%" r="78%">
          <stop offset="0" stopColor="#fffdfb"/><stop offset=".48" stopColor="#eadcf9"/><stop offset="1" stopColor="#c4a8dc"/>
        </radialGradient>
        <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f7dfad"/><stop offset=".5" stopColor="#e3b86f"/><stop offset="1" stopColor="#b98c55"/>
        </linearGradient>
        <linearGradient id={`${id}-wing`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".92"/><stop offset="1" stopColor="#c7a6ed" stopOpacity=".3"/>
        </linearGradient>
        <radialGradient id={`${id}-aura`}><stop offset="0" stopColor="#c9a7fa" stopOpacity=".32"/><stop offset="1" stopColor="#a47ad7" stopOpacity="0"/></radialGradient>
      </defs>
      <circle cx="110" cy="112" r="96" fill={`url(#${id}-aura)`}/>
      <g fill={`url(#${id}-wing)`} stroke="#e8dcff" strokeWidth="1.5" opacity=".92">
        <ellipse cx="93" cy="54" rx="24" ry="43" transform="rotate(-32 93 54)"/>
        <ellipse cx="129" cy="53" rx="23" ry="42" transform="rotate(31 129 53)"/>
      </g>
      <g fill="none" stroke="#d8c3f2" strokeWidth="1" opacity=".8">
        <path d="M91 27 Q105 48 104 76"/><path d="M128 26 Q115 48 116 76"/>
      </g>
      <g fill="none" stroke={`url(#${id}-gold)`} strokeWidth="3" strokeLinecap="round">
        <path d="M91 69 Q76 34 64 36"/><path d="M111 67 Q129 31 145 38"/>
      </g>
      <g fill={`url(#${id}-gold)`}><circle cx="64" cy="36" r="4.5"/><circle cx="145" cy="38" r="4.5"/></g>
      <ellipse cx="139" cy="126" rx="48" ry="29" fill={`url(#${id}-gold)`} transform="rotate(-8 139 126)"/>
      <path d="M123 99 Q132 126 123 151" fill="none" stroke="#6b526b" strokeWidth="9" strokeLinecap="round"/>
      <path d="M151 100 Q160 125 151 151" fill="none" stroke="#6b526b" strokeWidth="8" strokeLinecap="round"/>
      <path d="M179 125 L194 129 L180 135 Z" fill="#e8c99a"/>
      <ellipse cx="92" cy="119" rx="30" ry="31" fill={`url(#${id}-body)`} stroke="#fff5e8" strokeWidth="1.5"/>
      <ellipse cx="75" cy="112" rx="4.5" ry="7" fill="#59445d"/>
      <ellipse cx="97" cy="112" rx="4.5" ry="7" fill="#49304f"/>
      <circle cx="74" cy="109" r="1.8" fill="#fff"/><circle cx="96" cy="109" r="1.8" fill="#fff"/>
      <ellipse cx="69" cy="126" rx="5" ry="2.8" fill="#e8aebc" opacity=".42"/><ellipse cx="101" cy="126" rx="5" ry="2.8" fill="#e8aebc" opacity=".42"/>
      <path d="M80 130 Q87 138 95 130" fill="none" stroke="#59445d" strokeWidth="2.2" strokeLinecap="round"/>
      <g fill="none" stroke="#49304f" strokeWidth="2.4" strokeLinecap="round">
        <path d="M91 144 Q87 160 77 166"/><path d="M108 145 Q108 160 102 168"/>
        <path d="M128 149 Q133 163 128 171"/><path d="M91 144 Q91 158 92 165"/>
      </g>
      <g fill="none" stroke="#e8c99a" strokeWidth="1.2" opacity=".8">
        <path d="M93 119 Q139 89 175 112"/><path d="M110 123 Q145 99 174 120"/>
      </g>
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
      <a className={styles.agentLink} href="/agent" aria-label="Open Bii agent tasks">Agent tasks</a>
      {onDismiss ? <button type="button" className={styles.dismiss} onClick={onDismiss} aria-label="Hide Bii">×</button> : null}
    </section>
  );
}
