"use client";

import { useEffect, useState } from "react";
import { getIllustrativeSourceOpacity, getWavelengthStretchFactor } from "@/lib/cosmology/cosmic-redshift.mjs";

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

function HorizonSketch({ multiple }) {
  const centers = multiple ? [104, 216] : [160];
  return (
    <div className="cosmic-horizon-sketch">
      <svg viewBox="0 0 320 160" role="img" aria-label={multiple ? "Two observers with separate overlapping observable regions" : "One observer at the centre of an observer-centred horizon"}>
        {centers.map((cx, index) => (
          <g key={cx}>
            <circle cx={cx} cy="76" r="62" className="cosmic-horizon-ring" />
            <circle cx={cx} cy="76" r="4.5" className="cosmic-observer-dot" />
            <text x={cx} y="151" textAnchor="middle" className="cosmic-observer-label">Observer {index + 1}</text>
          </g>
        ))}
        {multiple && <text x="160" y="17" textAnchor="middle" className="cosmic-overlap-label">Overlapping regions</text>}
      </svg>
      <p>{multiple ? "Each observer has a horizon centred on their own location. The regions can overlap, but neither observer sits at the centre of a universal boundary." : "The horizon is centred on the observer. A distant observer would have a different observable region."}</p>
    </div>
  );
}

export default function CosmicHorizonExplorer() {
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState("observable");
  const [multipleObservers, setMultipleObservers] = useState(false);
  const [redshift, setRedshift] = useState(3);
  const active = horizons.find((item) => item.id === activeId) || horizons[0];
  const wavelengthStretch = getWavelengthStretchFactor(redshift);
  const sourceOpacity = getIllustrativeSourceOpacity(redshift);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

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
          <div className="cosmic-observer-control">
            <span>Observer perspective</span>
            <div role="group" aria-label="Select observer perspective">
              <button type="button" className={!multipleObservers ? "is-active" : ""} aria-pressed={!multipleObservers} onClick={() => setMultipleObservers(false)}>One observer</button>
              <button type="button" className={multipleObservers ? "is-active" : ""} aria-pressed={multipleObservers} onClick={() => setMultipleObservers(true)}>Two observers</button>
            </div>
          </div>
          <HorizonSketch multiple={multipleObservers} />

          <div className="cosmic-redshift-demo">
            <div className="cosmic-redshift-heading">
              <span>LIGHT STRETCHING WITH EXPANSION</span>
              <strong>Redshift z = {redshift}</strong>
            </div>
            <label htmlFor="cosmic-redshift-range">Illustrative redshift</label>
            <input id="cosmic-redshift-range" type="range" min="1" max="6" step="1" value={redshift} onChange={(event) => setRedshift(Number(event.target.value))} />
            <div className="cosmic-spectrum">
              <div><span>Emitted</span><i className="cosmic-spectrum-line cosmic-spectrum-emitted" /></div>
              <div><span>Observed</span><i className="cosmic-spectrum-line cosmic-spectrum-observed" style={{ width: Math.min(100, 22 * (redshift + 1)) + "%" }} /></div>
            </div>
            <div className="cosmic-fading-stage" aria-label="Illustrative distant galaxy fading">
              <span>Illustrative source appearance</span>
              <div className="cosmic-galaxy-glow" style={{ opacity: sourceOpacity, filter: `blur(${redshift * 0.25}px)` }}>✦</div>
              <small>Fainter light can become harder to observe as it is stretched and spread over time</small>
            </div>
            <p>At z = {redshift}, the observed wavelength is {wavelengthStretch}× the emitted wavelength. The source graphic is an artistic illustration only: actual brightness also depends on intrinsic luminosity, distance, dust, and the observing instrument.</p>
          </div>
          <p className="cosmic-horizon-footnote">
            Distances are approximate present-day comoving distances. Values depend on cosmological parameters and definitions. The sketch is conceptual, not to scale. Space does not end at these boundaries.
          </p>
        </section>
      )}
    </div>
  );
}
