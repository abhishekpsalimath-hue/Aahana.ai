"use client";

import { useState } from "react";
import { analyzePhishingUrl } from "@/lib/shield/phishing-url-triage.mjs";
import styles from "./phishing-url-review.module.css";

export default function PhishingUrlReview() {
  const [url, setUrl] = useState("");
  const [result, setResult] = useState(null);

  function review(event) {
    event.preventDefault();
    setResult(analyzePhishingUrl(url));
  }

  return (
    <section className={styles.panel} aria-labelledby="shield-url-review-title">
      <div className={styles.heading}>
        <div>
          <small>OFFLINE TRIAGE · NO NETWORK REQUESTS</small>
          <h2 id="shield-url-review-title">Review a suspicious link</h2>
          <p>Check a URL for a small set of visible warning signs before deciding what to do next.</p>
        </div>
        <span className={styles.tag}>LOCAL ONLY</span>
      </div>
      <form className={styles.form} onSubmit={review}>
        <label htmlFor="shield-phishing-url">URL to review</label>
        <div className={styles.controls}>
          <input
            id="shield-phishing-url"
            type="url"
            inputMode="url"
            autoComplete="off"
            maxLength={2048}
            placeholder="https://example.com"
            value={url}
            onChange={(event) => { setUrl(event.target.value); setResult(null); }}
            required
          />
          <button type="submit">Review URL</button>
        </div>
      </form>
      {result && (
        <div className={styles.result} role="status" aria-live="polite">
          {!result.ok ? (
            <p className={styles.error}>{result.error}</p>
          ) : (
            <>
              <div className={styles.resultTitle}>
                <b>{result.assessment === "review_required" ? "Manual review recommended" : "No obvious indicators found"}</b>
                <span>{result.hostname}</span>
              </div>
              {result.signals.length > 0 ? (
                <ul>
                  {result.signals.map((item) => (
                    <li key={item.code}><b>{item.label}.</b> {item.detail}</li>
                  ))}
                </ul>
              ) : (
                <p>No configured heuristic matched this URL. This does not establish that the destination is legitimate.</p>
              )}
              <small>{result.limitations}</small>
            </>
          )}
        </div>
      )}
      <p className={styles.disclaimer}>Never open a suspicious link to test it. This tool does not resolve DNS, follow redirects, fetch page content, query threat-intelligence services, or scan files. Treat the result as a triage aid, not a security verdict.</p>
    </section>
  );
}
