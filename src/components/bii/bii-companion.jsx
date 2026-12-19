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
  const face = expressions[state] || expressions.idle;
  const gradientId = useId().replace(/:/g, "");
  const plumId = `${gradientId}-plum`;
  const pearlId = `${gradientId}-pearl`;
  const wingId = `${gradientId}-wing`;
  const goldId = `${gradientId}-gold`;
  const shadowId = `${gradientId}-shadow`;
  return (
    <svg className={styles.artwork} viewBox="0 0 220 220" role="img" aria-label="Bii, Aahana's friendly bee-inspired companion">
      <defs>
        <linearGradient id={plumId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#9b78c2"/><stop offset=".55" stopColor="#69458f"/><stop offset="1" stopColor="#4c306c"/>
        </linearGradient>
        <linearGradient id={pearlId} x1="0" y1="0" x2=".8" y2="1">
          <stop offset="0" stopColor="#fffdf8"/><stop offset="1" stopColor="#f1dfcc"/>
        </linearGradient>
        <linearGradient id={wingId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fffaff" stopOpacity=".92"/><stop offset=".55" stopColor="#d9c3f2" stopOpacity=".68"/><stop offset="1" stopColor="#a98bd0" stopOpacity=".32"/>
        </linearGradient>
        <linearGradient id={goldId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f7dfb0"/><stop offset="1" stopColor="#c69c63"/>
        </linearGradient>
        <filter id={shadowId} x="-30%" y="-30%" width="160%" height="170%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="3"/><feOffset dy="3"/><feComponentTransfer><feFuncA type="linear" slope=".18"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>
      {/* Delicate translucent wings sit behind the body, not beside the face like headphones. */}
      <g stroke="#d9c6ee" strokeWidth="1.4" fill={`url(#${wingId})`}>
        <path d="M78 105 C42 66 15 73 21 112 C25 139 52 149 83 128 C92 121 91 113 78 105Z"/>
        <path d="M142 105 C178 66 205 73 199 112 C195 139 168 149 137 128 C128 121 129 113 142 105Z"/>
        <path d="M79 119 C43 116 31 145 54 161 C70 172 91 153 91 132Z" opacity=".78"/>
        <path d="M141 119 C177 116 189 145 166 161 C150 172 129 153 129 132Z" opacity=".78"/>
      </g>
      <g fill="none" stroke="#c4a9df" strokeWidth="1" opacity=".7">
        <path d="M79 112 Q51 104 30 89 M78 118 Q52 126 42 143 M141 112 Q169 104 190 89 M142 118 Q168 126 178 143"/>
      </g>
      {/* Small antennae with warm pearl tips. */}
      <g fill="none" stroke="#76558f" strokeWidth="4" strokeLinecap="round">
        <path d="M88 47 Q78 20 66 18"/><path d="M132 47 Q142 20 154 18"/>
      </g>
      <g fill={`url(#${goldId})`} stroke="#fff0ce" strokeWidth="1.5"><circle cx="65" cy="17" r="6"/><circle cx="155" cy="17" r="6"/></g>
      {/* Rounded plum hood and large soft pearl face. */}
      <g filter={`url(#${shadowId})`}>
        <path d="M51 89 C51 48 79 34 110 34 C141 34 169 48 169 89 L166 119 C163 143 143 157 110 157 C77 157 57 143 54 119Z" fill={`url(#${plumId})`} stroke="#d7b98d" strokeWidth="2"/>
        <path d="M62 91 C62 58 82 48 110 48 C138 48 158 58 158 91 L156 115 C153 133 137 144 110 144 C83 144 67 133 64 115Z" fill={`url(#${pearlId})`} stroke="#f4e2ca" strokeWidth="1.4"/>
      </g>
      {/* Expression: gentle, boyish, simple and warm. */}
      {face.eyes === "happy" ? (
        <g fill="none" stroke="#493653" strokeWidth="4" strokeLinecap="round"><path d="M83 91 Q91 81 99 91"/><path d="M121 91 Q129 81 137 91"/></g>
      ) : face.eyes === "closed" ? (
        <g fill="none" stroke="#493653" strokeWidth="3.5" strokeLinecap="round"><path d="M83 91 Q91 96 99 91"/><path d="M121 91 Q129 96 137 91"/></g>
      ) : face.eyes === "thinking" ? (
        <g fill="#493653"><ellipse cx="91" cy="91" rx="4" ry="6"/><ellipse cx="130" cy="91" rx="4" ry="6"/></g>
      ) : face.eyes === "focused" ? (
        <g fill="#493653"><ellipse cx="91" cy="91" rx="3.5" ry="5"/><ellipse cx="130" cy="91" rx="3.5" ry="5"/></g>
      ) : (
        <g fill="#493653"><ellipse cx="91" cy="91" rx="4" ry="6"/><ellipse cx="130" cy="91" rx="4" ry="6"/></g>
      )}
      <path d={face.smile === "wide" ? "M99 111 Q110 124 121 111" : "M102 111 Q110 119 118 111"} fill="none" stroke="#9a6d79" strokeWidth="2.5" strokeLinecap="round"/>
      <ellipse cx="76" cy="108" rx="7" ry="4" fill="#e9b7b0" opacity=".28"/><ellipse cx="144" cy="108" rx="7" ry="4" fill="#e9b7b0" opacity=".28"/>
      {/* Small body with restrained bee-like banding. */}
      <path d="M78 148 Q110 160 142 148 L151 177 Q148 195 110 198 Q72 195 69 177Z" fill={`url(#${plumId})`} stroke="#d7b98d" strokeWidth="1.8"/>
      <path d="M73 165 Q110 178 147 165 L149 176 Q110 190 71 176Z" fill="#e8c98b" opacity=".9"/>
      {/* Signature neck cloth with A emblem. */}
      <path d="M89 144 Q110 152 131 144 L127 169 Q110 181 93 169Z" fill="#805da3" stroke="#e8c98b" strokeWidth="1.8"/>
      <path d="M110 151 L118 166 H114 L112 162 H107 L105 166 H101Z" fill="#fff0ce"/>
      {/* Tiny arms and feet: organic, not robotic. */}
      <g stroke="#684a83" strokeWidth="5" strokeLinecap="round" fill="none"><path d="M75 163 Q61 171 58 181"/><path d="M145 163 Q159 171 162 181"/><path d="M91 194 L86 204"/><path d="M129 194 L134 204"/></g>
      <g fill={`url(#${goldId})`}><ellipse cx="84" cy="206" rx="7" ry="3.5"/><ellipse cx="136" cy="206" rx="7" ry="3.5"/></g>
      {/* Small side A badge, integrated into the hood. */}
      <circle cx="159" cy="91" r="10" fill="#76539a" stroke="#e8c98b" strokeWidth="1.5"/>
      <text x="159" y="95" textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff0ce">A</text>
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
      <button type="button" className={styles.companion} onClick={onActivate} aria-label={`Bii, ${status}. Open assistant`} aria-haspopup="dialog">
        <span className={styles.aura} aria-hidden="true" />
        <span className={styles.character} aria-hidden="true"><BiiThreeDArtwork state={safeState} reducedMotion={reducedMotion} fallback={<BiiArtwork state={safeState} />}/></span>
        <span className={styles.name}>Bii</span>
        <span className={styles.status} role="status" aria-live="polite">{status}</span>
      </button>
      {onDismiss ? <button type="button" className={styles.dismiss} onClick={onDismiss} aria-label="Hide Bii">×</button> : null}
    </section>
  );
}
