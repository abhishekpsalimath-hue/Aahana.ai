"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { LINGUA_LANGUAGES, LINGUA_SECTIONS, getLinguaLanguage } from "@/lib/lingua/catalog.mjs";
import "./lingua.css";

export default function LinguaWorkspace({ userEmail = "" }) {
  const [languageId, setLanguageId] = useState("kn");
  const [sectionId, setSectionId] = useState("lessons");
  const [level, setLevel] = useState("beginner");
  const language = useMemo(() => getLinguaLanguage(languageId), [languageId]);
  const section = LINGUA_SECTIONS.find((item) => item.id === sectionId);

  return (
    <main className="lingua-page">
      <header className="lingua-header">
        <Link className="lingua-brand" href="/">AAHANA <span>LINGUA</span></Link>
        <nav aria-label="Lingua navigation">
          <Link href="/">Assistant</Link>
          <Link href="/learn">Student Mode</Link>
          <span className="lingua-account">{userEmail || "Private workspace"}</span>
        </nav>
      </header>

      <section className="lingua-hero">
        <div className="lingua-orbit" aria-hidden="true"><span/><i/><b/></div>
        <div className="lingua-eyebrow">A NEW WAY TO FIND YOUR VOICE</div>
        <h1>Every language<br/><em>opens a universe.</em></h1>
        <p>Learn at your pace. Start with the words you need, build confidence through practice, and grow one conversation at a time.</p>
        <div className="lingua-tutor">
          <div className="lingua-tutor-mark" aria-hidden="true">A</div>
          <div><strong>Your personal tutor</strong><span>Founder-led tutor identity · portrait connection pending</span></div>
          <small>PERSONAL</small>
        </div>
      </section>

      <section className="lingua-setup" aria-labelledby="lingua-language-heading">
        <div className="lingua-section-heading">
          <div><span>01 / CHOOSE YOUR JOURNEY</span><h2 id="lingua-language-heading">Which language will you explore?</h2></div>
          <p>15 languages to begin with</p>
        </div>
        <div className="lingua-language-grid">
          {LINGUA_LANGUAGES.map((item) => (
            <button key={item.id} type="button" className={languageId === item.id ? "lingua-language selected" : "lingua-language"}
              aria-pressed={languageId === item.id} onClick={() => setLanguageId(item.id)}>
              <strong lang={item.id}>{item.nativeName}</strong><span>{item.name}</span>
              <i aria-hidden="true">{languageId === item.id ? "✓" : "＋"}</i>
            </button>
          ))}
        </div>
        <div className="lingua-level">
          <label htmlFor="lingua-level">Your starting level</label>
          <select id="lingua-level" value={level} onChange={(event) => setLevel(event.target.value)}>
            <option value="beginner">Beginner — start from the basics</option>
            <option value="elementary">Elementary — I know a few words</option>
            <option value="intermediate">Intermediate — build fluency</option>
            <option value="advanced">Advanced — refine expression</option>
          </select>
        </div>
      </section>

      <section className="lingua-sections" aria-labelledby="lingua-sections-heading">
        <div className="lingua-section-heading">
          <div><span>02 / YOUR LEARNING SPACE</span><h2 id="lingua-sections-heading">Choose how you want to learn</h2></div>
          <p>Eight learning paths</p>
        </div>
        <div className="lingua-section-grid">
          {LINGUA_SECTIONS.map((item) => (
            <button key={item.id} type="button" className={sectionId === item.id ? "lingua-path selected" : "lingua-path"}
              aria-pressed={sectionId === item.id} onClick={() => setSectionId(item.id)}>
              <span className="lingua-path-icon" aria-hidden="true">{item.icon}</span>
              <strong>{item.title}</strong><small>{item.detail}</small>
              <i aria-hidden="true">↗</i>
            </button>
          ))}
        </div>
      </section>

      <section className="lingua-launch" aria-live="polite">
        <div><span>YOUR NEXT STEP</span><h2>{section?.title} in {language?.name}</h2>
          <p>{section?.detail} Your selected level: {level}.</p></div>
        <div className="lingua-launch-status"><span className="lingua-status-dot"/> Learning workspace foundation</div>
        <p className="lingua-honesty">This first release provides language and learning-path selection. Guided AI lessons, live speaking/listening, tutor voice, progress sync, certificates and payments are not yet enabled.</p>
      </section>

      <footer className="lingua-footer"><span>AAHANA LINGUA · LEARN AT YOUR OWN PACE</span><Link href="/">Back to Aahana</Link></footer>
    </main>
  );
}
