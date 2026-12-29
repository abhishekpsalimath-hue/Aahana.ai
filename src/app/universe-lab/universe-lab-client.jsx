"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AahanaUniverseEnvironment from "@/components/aahana-universe-environment";
import { getUniverseObjectInfo } from "@/lib/universe/object-info.mjs";
import "./universe-lab.css";

export default function UniverseLabExperience() {
  const [selectedName, setSelectedName] = useState("");
  const selectedObject = getUniverseObjectInfo(selectedName);

  useEffect(() => {
    const onSelection = (event) => {
      setSelectedName(typeof event.detail === "string" ? event.detail : "");
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setSelectedName("");
        window.dispatchEvent(new CustomEvent("aahana-universe-selection", { detail: "" }));
      }
    };
    window.addEventListener("aahana-universe-selection", onSelection);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("aahana-universe-selection", onSelection);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  function clearSelection() {
    window.dispatchEvent(new CustomEvent("aahana-universe-selection", { detail: "" }));
  }

  return (
    <main className="shell universe-lab-shell">
      <div className="space-background universe-lab-background" aria-hidden="true">
        <AahanaUniverseEnvironment />
      </div>
      <section className="main-panel universe-lab-panel">
        <header className="universe-lab-header">
          <Link className="universe-lab-brand" href="/">Aahana <span>AI</span></Link>
          <nav aria-label="Workspace navigation">
            <Link href="/">Assistant</Link>
            <Link href="/learn">Student Mode</Link>
          </nav>
        </header>

        <div className="universe-lab-intro">
          <span className="universe-lab-eyebrow">AAHANA · COSMIC EXPLORATION</span>
          <h1>Explore the <em>Universe.</em></h1>
          <p>Move through a living cosmic environment. Drag to orbit, scroll to zoom, and select a world to discover it.</p>
        </div>

        <div className="universe-lab-hud" aria-live="polite">
          <span className="universe-lab-live"><i /> 360° SPACE</span>
          <span>Drag · Orbit</span>
          <span>Scroll · Zoom</span>
          <span>Tap · Discover</span>
        </div>

        {selectedObject && (
          <aside className="universe-lab-discovery" aria-label="Selected celestial object">
            <button type="button" className="universe-lab-close" onClick={clearSelection} aria-label="Close object details">×</button>
            <span className="universe-lab-card-kicker">CELESTIAL DISCOVERY</span>
            <h2>{selectedObject.title}</h2>
            <span className="universe-lab-category">{selectedObject.category}</span>
            <p>{selectedObject.description}</p>
          </aside>
        )}

        <footer className="universe-lab-footer">
          <span>Deep space, at your pace.</span>
          <Link href="/">Return to Aahana</Link>
        </footer>
      </section>
    </main>
  );
}
