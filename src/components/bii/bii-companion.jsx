"use client";

import { useEffect, useState } from "react";
import { getBiiStateLabel, isBiiState } from "./bii-state.mjs";
import styles from "./bii-companion.module.css";

const expressions = {
  idle: "• •",
  wake: "◡ ◡",
  listening: "• •",
  thinking: "⌒ ⌒",
  researching: "• •",
  creating: "✦ ✦",
  executing: "• •",
  success: "⌣ ⌣",
  recovery: "⌒ ⌒",
  rest: "— —",
};

export default function BiiCompanion({
  state = "idle",
  label,
  compact = false,
  onActivate,
  onDismiss,
}) {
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
    <section
      className={`${styles.root} ${compact ? styles.compact : ""} ${reducedMotion ? styles.reducedMotion : ""}`}
      data-bii-state={safeState}
      aria-label="Bii AI companion"
    >
      <button
        type="button"
        className={styles.companion}
        onClick={onActivate}
        aria-label={`Bii, ${status}. Open assistant`}
        aria-haspopup="dialog"
      >
        <span className={styles.aura} aria-hidden="true" />
        <span className={styles.character} aria-hidden="true">
          <span className={styles.wings}><i /><i /></span>
          <span className={styles.antenna}><i /><i /></span>
          <span className={styles.head}>
            <span className={styles.face}>
              <span className={styles.eyes}>{expressions[safeState]}</span>
              <span className={styles.smile} />
            </span>
            <span className={styles.earMark}>ai</span>
          </span>
          <span className={styles.body}>
            <span className={styles.bodyBand} />
            <span className={styles.neckCloth}><i>A</i></span>
          </span>
          <span className={styles.feet}><i /><i /></span>
        </span>
        <span className={styles.name}>Bii</span>
        <span className={styles.status} role="status" aria-live="polite">{status}</span>
      </button>
      {onDismiss ? (
        <button type="button" className={styles.dismiss} onClick={onDismiss} aria-label="Hide Bii">
          ×
        </button>
      ) : null}
    </section>
  );
}
