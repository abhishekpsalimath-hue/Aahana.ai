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
          <stop offset="0" stopColor="#f7dfad"/><stop offset=".5" stopColor="#e8bd78"/><stop offset="1" stopColor="#c49a62"/>
        </linearGradient>
        <linearGradient id={`${id}-wing`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".9"/><stop offset="1" stopColor="#c7a6ed" stopOpacity=".28"/>
        </linearGradient>
        <radialGradient id={`${id}-aura`}><stop offset="0" stopColor="#c9a7fa" stopOpacity=".28"/><stop offset="1" stopColor="#a47ad7" stopOpacity="0"/></radialGradient>
      </defs>
      <circle cx="110" cy="112" r="96" fill={`url(#${id}-aura)`}/>
      <g className={styles.wingRear} fill={`url(#${id}-wing)`} stroke="#e8dcff" strokeWidth="1.2" opacity=".68">
        <ellipse cx="78" cy="69" rx="15" ry="27" transform="rotate(-48 78 69)"/>
        <ellipse cx="142" cy="68" rx="15" ry="26" transform="rotate(46 142 68)"/>
        <path d="M67 51 Q80 67 88 84 M151 51 Q139 68 133 83 M78 65 Q73 72 72 79 M140 65 Q147 72 147 79" fill="none" stroke="#d8c3f2" strokeWidth=".9"/>
      </g>
      <g className={styles.wingFront} fill={`url(#${id}-wing)`} stroke="#e8dcff" strokeWidth="1.4" opacity=".9">
        <ellipse cx="91" cy="51" rx="22" ry="41" transform="rotate(-31 91 51)"/>
        <ellipse cx="128" cy="50" rx="21" ry="39" transform="rotate(30 128 50)"/>
        <path d="M91 15 Q103 45 102 76 M128 14 Q116 44 116 76 M92 34 Q82 46 79 58 M127 33 Q138 46 140 57 M101 47 Q91 52 86 63 M117 46 Q128 52 134 63 M102 58 Q107 65 108 73 M116 58 Q111 65 110 73" fill="none" stroke="#d8c3f2" strokeWidth="1"/>
      </g>
      <g fill="none" stroke="#e8bd78" strokeWidth="2.8" strokeLinecap="round">
        <path d="M89 80 Q74 37 63 36"/><path d="M110 79 Q128 34 145 38"/>
      </g>
      <g fill="#e8bd78"><circle cx="63" cy="36" r="4.2"/><circle cx="145" cy="38" r="4.2"/></g>
      <ellipse cx="140" cy="126" rx="47" ry="28" fill={`url(#${id}-gold)`} transform="rotate(-8 140 126)"/>
      <path d="M123 99 Q132 126 123 151 M151 100 Q160 125 151 151" fill="none" stroke="#705b70" strokeWidth="8" strokeLinecap="round"/>
      <path d="M180 125 L194 129 L180 135 Z" fill="#e8bd78"/>
      <ellipse cx="91" cy="119" rx="31" ry="32" fill={`url(#${id}-body)`} stroke="#fff5e8" strokeWidth="1.5"/>
      <ellipse className={styles.eye} cx="75" cy="112" rx="4.5" ry="7" fill="#49364f"/><ellipse className={styles.eye} cx="98" cy="112" rx="4.5" ry="7" fill="#49364f"/>
      <circle cx="74" cy="109" r="1.8" fill="#fff"/><circle cx="97" cy="109" r="1.8" fill="#fff"/>
      <ellipse cx="69" cy="126" rx="5" ry="2.8" fill="#e8aebc" opacity=".42"/><ellipse cx="103" cy="126" rx="5" ry="2.8" fill="#e8aebc" opacity=".42"/>
      <path d="M81 130 Q88 138 96 130" fill="none" stroke="#59445d" strokeWidth="2.1" strokeLinecap="round"/>
      <g fill="none" stroke="#49364f" strokeWidth="2.2" strokeLinecap="round">
        <path d="M88 146 Q82 160 76 166"/><path d="M104 147 Q106 160 101 168"/><path d="M125 149 Q131 163 127 170"/>
        <path d="M96 147 Q95 159 93 165"/><path d="M116 148 Q120 160 118 167"/><path d="M137 145 Q143 158 141 164"/>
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
      {onDismiss ? <button type="button" className={styles.dismiss} onClick={onDismiss} aria-label="Hide Bii">×</button> : null}
    </section>
  );
}
