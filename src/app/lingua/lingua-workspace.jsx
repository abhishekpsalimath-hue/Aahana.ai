"use client";

import { useState } from "react";
import { LINGUA_LANGUAGES, LINGUA_SECTIONS } from "@/lib/learning/lingua-catalog.mjs";
import "./lingua.css";

export default function LinguaWorkspace({ userEmail = "" }) {
  const [selectedLanguage, setSelectedLanguage] = useState("en");
  const [activeSection, setActiveSection] = useState("lessons");
  const selected = LINGUA_LANGUAGES.find((language) => language.code === selectedLanguage);
  const currentSection = LINGUA_SECTIONS.find((section) => section.id === activeSection);

  return (
    <main className="lingua-shell">
      <div className="lingua-stars" aria-hidden="true" />
      <header className="lingua-topbar">
        <a className="lingua-brand" href="/" aria-label="Aahana AI home">
          <span className="lingua-brand-mark" aria-hidden="true">A</span>
          <span>Aahana <em>Lingua</em></span>
        </a>
        <nav className="lingua-top-links" aria-label="Workspace navigation">
          <a href="/">Assistant</a>
          <a href="/learn">Student Mode</a>
          <span className="lingua-account">{userEmail || "Private workspace"}</span>
        </nav>
      </header>

      <section className="lingua-hero" aria-labelledby="lingua-title">
        <p className="lingua-eyebrow"><span /> LANGUAGE LEARNING, YOUR WAY</p>
        <h1 id="lingua-title">A new language.<br /><span>A wider world.</span></h1>
        <p className="lingua-intro">Choose a language to begin shaping your learning journey. Start with the foundations and grow at your own pace.</p>
        <div className="lingua-tutor-note">
          <span className="lingua-tutor-mark" aria-hidden="true">✦</span>
          <div>
            <strong>Founder-led tutor experience</strong>
            <p>The approved tutor portrait and voice are not connected in this initial release. No substitute character is shown.</p>
          </div>
        </div>
      </section>

      <section className="lingua-section" aria-labelledby="language-heading">
        <div className="lingua-section-heading">
          <div>
            <p className="lingua-kicker">01 / YOUR STARTING POINT</p>
            <h2 id="language-heading">What would you like to learn?</h2>
          </div>
          <span className="lingua-count">15 languages</span>
        </div>
        <div className="lingua-language-grid" role="group" aria-label="Choose a language to learn">
          {LINGUA_LANGUAGES.map((language) => (
            <button
              className={selectedLanguage === language.code ? "lingua-language is-selected" : "lingua-language"}
              type="button"
              key={language.code}
              onClick={() => setSelectedLanguage(language.code)}
              aria-pressed={selectedLanguage === language.code}
            >
              <span className="lingua-language-native" lang={language.code} dir={language.direction ?? "ltr"}>{language.nativeName}</span>
              <span className="lingua-language-name">{language.name}</span>
              <span className="lingua-language-check" aria-hidden="true">{selectedLanguage === language.code ? "✓" : "+"}</span>
            </button>
          ))}
        </div>
        <p className="lingua-selection" role="status">Selected: <strong>{selected?.name}</strong></p>
      </section>

      <section className="lingua-section lingua-learning" aria-labelledby="learning-heading">
        <div className="lingua-section-heading">
          <div>
            <p className="lingua-kicker">02 / YOUR LEARNING SPACE</p>
            <h2 id="learning-heading">Learn {selected?.name}</h2>
          </div>
          <span className="lingua-count">8 learning areas</span>
        </div>
        <div className="lingua-area-grid" role="group" aria-label="Learning areas">
          {LINGUA_SECTIONS.map((section, index) => (
            <button
              className={activeSection === section.id ? "lingua-area is-active" : "lingua-area"}
              type="button"
              key={section.id}
              onClick={() => setActiveSection(section.id)}
              aria-pressed={activeSection === section.id}
            >
              <span className="lingua-area-number">0{index + 1}</span>
              <strong>{section.title}</strong>
              <span>{section.description}</span>
              <small>{section.availability}</small>
            </button>
          ))}
        </div>
        <div className="lingua-status-panel" aria-live="polite">
          <div>
            <p className="lingua-kicker">SELECTED AREA</p>
            <h3>{currentSection?.title}</h3>
            <p>{currentSection?.description}</p>
          </div>
          <span className="lingua-coming-soon">Initial experience · Learning engine not connected</span>
        </div>
      </section>

      <footer className="lingua-footer">
        <span>Aahana AI · Lingua</span>
        <span>Language selection is local to this session. Profile sync, curriculum, speech and progress are not active yet.</span>
      </footer>
    </main>
  );
}
