"use client";

import { useEffect, useId, useState } from "react";
import { getBiiStateLabel, isBiiState } from "./bii-state.mjs";
import styles from "./bii-companion.module.css";
import BiiThreeDArtwork from "./bii-three-d-artwork";

function BiiArtwork() {
  const id = useId().replace(/:/g, "");
  return (
    <svg className={styles.artwork} viewBox="0 0 220 240" role="img" aria-label="Bii, Aahana's bee companion">
      <defs>
        <radialGradient id={`${id}-fur`} cx="35%" cy="24%" r="80%"><stop offset="0" stopColor="#ffd77a"/><stop offset=".62" stopColor="#f2a92f"/><stop offset="1" stopColor="#bd741f"/></radialGradient>
        <linearGradient id={`${id}-wing`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".88"/><stop offset="1" stopColor="#bd91f0" stopOpacity=".34"/></linearGradient>
        <linearGradient id={`${id}-metal`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f0d5ff"/><stop offset=".55" stopColor="#a982ce"/><stop offset="1" stopColor="#59416e"/></linearGradient>
        <radialGradient id={`${id}-aura`}><stop offset="0" stopColor="#c9a7fa" stopOpacity=".28"/><stop offset="1" stopColor="#a47ad7" stopOpacity="0"/></radialGradient>
      </defs>
      <circle cx="110" cy="122" r="108" fill={`url(#${id}-aura)`}/>
      <g className={styles.wingRear} fill={`url(#${id}-wing)`} stroke="#e8d4ff" strokeWidth="1.4" opacity=".72">
        <path d="M79 108 C43 92 26 58 48 46 C70 35 91 71 94 105Z"/><path d="M141 108 C177 92 194 58 172 46 C150 35 129 71 126 105Z"/>
        <path d="M49 48 Q74 73 88 103 M171 48 Q146 73 132 103" fill="none" strokeWidth="1.1"/>
      </g>
      <g className={styles.wingFront} fill={`url(#${id}-wing)`} stroke="#f0ddff" strokeWidth="1.6">
        <path d="M80 116 C33 109 17 76 35 59 C57 42 85 77 96 112Z"/><path d="M140 116 C187 109 203 76 185 59 C163 42 135 77 124 112Z"/>
        <path d="M37 61 Q69 80 91 112 M183 61 Q151 80 129 112 M54 61 Q68 87 79 103 M166 61 Q152 87 141 103" fill="none" stroke="#e7d3ff" strokeWidth="1.15"/>
      </g>
      <g fill="none" stroke="#39213e" strokeWidth="5" strokeLinecap="round"><path d="M88 55 Q75 24 62 20 M132 55 Q145 24 158 20"/></g>
      <g fill="#39213e"><ellipse cx="61" cy="19" rx="10" ry="6" transform="rotate(-24 61 19)"/><ellipse cx="159" cy="19" rx="10" ry="6" transform="rotate(24 159 19)"/></g>
      <ellipse cx="110" cy="167" rx="43" ry="49" fill={`url(#${id}-fur)`}/>
      <path d="M68 148 Q110 165 152 148 L151 163 Q110 180 69 163Z" fill="#39213e"/><path d="M69 184 Q110 199 151 184 L147 199 Q110 214 73 199Z" fill="#39213e"/>
      <ellipse cx="110" cy="89" rx="62" ry="60" fill={`url(#${id}-fur)`}/>
      <g fill="none" stroke={`url(#${id}-metal)`} strokeWidth="7"><ellipse cx="83" cy="43" rx="22" ry="17"/><ellipse cx="137" cy="43" rx="22" ry="17"/></g>
      <g fill="#291b42"><ellipse cx="83" cy="43" rx="16" ry="12"/><ellipse cx="137" cy="43" rx="16" ry="12"/></g>
      <g fill="#f9eaff" opacity=".65"><ellipse cx="77" cy="39" rx="5" ry="2" transform="rotate(-28 77 39)"/><ellipse cx="131" cy="39" rx="5" ry="2" transform="rotate(-28 131 39)"/></g>
      <g fill="#39213e"><ellipse cx="88" cy="91" rx="8" ry="12"/><ellipse cx="132" cy="91" rx="8" ry="12"/></g>
      <g fill="#fff"><circle cx="85" cy="86" r="3.5"/><circle cx="129" cy="86" r="3.5"/></g>
      <g fill="none" stroke="#48253a" strokeWidth="4" strokeLinecap="round"><path d="M76 72 Q87 64 97 72 M123 72 Q134 64 144 72"/></g>
      <g fill="#f47d87" opacity=".5"><ellipse cx="68" cy="111" rx="10" ry="5"/><ellipse cx="152" cy="111" rx="10" ry="5"/></g>
      <path d="M99 112 Q110 124 121 112" fill="none" stroke="#5a293b" strokeWidth="3" strokeLinecap="round"/>
      <g fill="none" stroke="#39213e" strokeWidth="9" strokeLinecap="round"><path d="M73 151 Q54 166 62 184 M147 151 Q166 166 158 184"/></g>
      <g fill="#39213e"><ellipse cx="91" cy="215" rx="15" ry="13"/><ellipse cx="129" cy="215" rx="15" ry="13"/></g>
      <rect x="75" y="139" width="70" height="28" rx="10" fill="#382344" stroke="#9f79bf" strokeWidth="2"/><rect x="99" y="142" width="22" height="22" rx="5" fill="#281934" stroke="#c58cff" strokeWidth="1.5"/>
      <path d="M110 146 L104 159 L110 156 L116 159Z" fill="#d6aaff"/>
    </svg>
  );
}

export default function BiiCompanion({ state = "idle", expression = null, label, compact = false, onActivate, onDismiss }) {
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
        <span className={styles.character} aria-hidden="true"><BiiThreeDArtwork state={safeState} expression={expression} reducedMotion={reducedMotion} fallback={<BiiArtwork />}/></span>
        <span className={styles.name}>Bii</span>
        <span className={styles.status} role="status" aria-live="polite">{status}</span>
      </button>
      {onDismiss ? <button type="button" className={styles.dismiss} onClick={onDismiss} aria-label="Hide Bii">×</button> : null}
    </section>
  );
}
