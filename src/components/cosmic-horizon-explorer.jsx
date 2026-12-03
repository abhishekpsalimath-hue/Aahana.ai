"use client";

import { useState } from "react";

const horizons = [
  {
    id: "observable",
    label: "Observable",
    distance: "≈ 46.5 billion light-years",
    title: "The particle horizon",
    explanation: "The farthest comoving distance from which light or other signals have had time to reach us since the hot Big Bang. It describes what can, in principle, have influenced us by now—not the edge of all space.",
    note: "Observer-centred · not a physical wall",
  },
  {
    id: "event",
    label: "Event horizon",
    distance: "≈ 16 billion light-years",
    title: "The cosmic event horizon",
    explanation: "A boundary for signals sent from here now: beyond this present-day distance, those signals will never reach us if the observed accelerated expansion continues as in the standard cosmological model.",
    note: "A future-reach limit · model-dependent",
  },
  {
    id: "future",
    label: "Future visibility",
    distance: "≈ 62 billion light-years",
    title: "The future visibility limit",
    explanation: "An approximate maximum comoving distance from which light emitted at some time in a galaxy's history could ever reach us, under a constant-dark-energy assumption. It is not the same boundary as the event horizon.",
    note: "A model-based visibility limit · not a wall",
  },
  {
    id: "cmb",
    label: "CMB surface",
    distance: "≈ 45.7 billion light-years",
    title: "The last-scattering surface",
    explanation: "The distant surface in our past from which the cosmic microwave background was released when the early universe became transparent. It lies close to, but is not identical with, the particle horizon.",
    note: "The oldest light we can observe directly",
  },
];

export default function CosmicHorizonExplorer() {
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState("observable");
  const active = horizons.find((item) => item.id === activeId) || horizons[0];

  return (
    <div className="cosmic-explorer">
      <button
        className="cosmic-explorer-launch"
        type="button"
        aria-expanded={open}
        aria-controls="cosmic-horizon-panel"
        onClick={() => setOpen((value) => !value)}
      >
        <span aria-hidden="true">✧</span> {open ? "Close cosmos guide" : "Explore the cosmos"}
      </button>
      {open && (
        <section className="cosmic-horizon-panel" id="cosmic-horizon-panel" aria-label="Cosmic horizons guide">
          <div className="cosmic-horizon-heading">
            <div>
              <span className="cosmic-horizon-eyebrow">A GUIDE TO OUR COSMIC VIEW</span>
              <h2>How far can we see?</h2>
            </div>
            <button type="button" className="cosmic-horizon-close" onClick={() => setOpen(false)} aria-label="Close cosmos guide">×</button>
          </div>
          <div className="cosmic-horizon-tabs" role="group" aria-label="Choose a cosmic boundary">
            {horizons.map((item) => (
              <button
                type="button"
                key={item.id}
                className={item.id === activeId ? "is-active" : ""}
                aria-pressed={item.id === activeId}
                onClick={() => setActiveId(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="cosmic-horizon-reading" aria-live="polite">
            <span className="cosmic-horizon-distance">{active.distance}</span>
            <h3>{active.title}</h3>
            <p>{active.explanation}</p>
            <span className="cosmic-horizon-note">{active.note}</span>
          </div>
          <p className="cosmic-horizon-footnote">
            Distances are approximate present-day comoving distances. Values depend on cosmological parameters and definitions. Every observer has their own horizons; space does not end at these boundaries.
          </p>
        </section>
      )}
    </div>
  );
}
