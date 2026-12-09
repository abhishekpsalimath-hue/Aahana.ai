"use client";

import { useEffect, useState } from "react";

export default function Error({ error, reset }) {
  const [copyStatus, setCopyStatus] = useState("");
  const [showCopyFallback, setShowCopyFallback] = useState(false);

  useEffect(() => {
    console.error("Aahana workspace render error", {
      message: error?.message || "Unknown workspace error",
      digest: error?.digest || null,
      stack: error?.stack || null,
    });
  }, [error]);

  const details = [
    "Aahana workspace failed to load.",
    `Message: ${error?.message || "No message supplied"}`,
    `Reference: ${error?.digest || "not available"}`,
    error?.stack ? `Stack:\n${error.stack}` : "Stack: not available in this browser error boundary",
  ].join("\n");

  const visibleDetails = [
    "Aahana workspace failed to load.",
    `Message: ${error?.message || "No message supplied"}`,
    `Reference: ${error?.digest || "not available"}`,
  ].join("\n");

  async function copyDetails() {
    setCopyStatus("");
    setShowCopyFallback(false);
    try {
      if (navigator.clipboard?.writeText && window.isSecureContext) {
        await navigator.clipboard.writeText(details);
        setCopyStatus("Error details copied. Paste them into your support message.");
        return;
      }
    } catch {
      // Continue to the compatibility fallback below.
    }

    try {
      const field = document.createElement("textarea");
      field.value = details;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.opacity = "0";
      field.style.pointerEvents = "none";
      document.body.appendChild(field);
      field.select();
      field.setSelectionRange(0, field.value.length);
      const copied = document.execCommand("copy");
      document.body.removeChild(field);
      if (copied) {
        setCopyStatus("Error details copied. Paste them into your support message.");
      } else {
        setShowCopyFallback(true);
        setCopyStatus("Automatic copying is blocked. Select the text below and copy it manually.");
      }
    } catch {
      setShowCopyFallback(true);
      setCopyStatus("Automatic copying is unavailable. Select the text below and copy it manually.");
    }
  }

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "24px", background: "#090711", color: "#f4efff", fontFamily: "system-ui, sans-serif" }}>
      <section style={{ width: "min(100%, 520px)", padding: "28px", border: "1px solid rgba(196, 171, 255, .22)", borderRadius: "20px", background: "#14101f" }}>
        <p style={{ color: "#c7b3f4", marginTop: 0 }}>AAHANA AI · WORKSPACE</p>
        <h1 style={{ fontSize: "26px", marginBottom: "10px" }}>Your workspace hit an error</h1>
        <p style={{ color: "#c9c2d6", lineHeight: 1.6 }}>Your sign-in is separate from this loading issue. Your account and saved data have not been changed.</p>
        <div role="alert" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", padding: "12px", borderRadius: "10px", background: "#0c0913", color: "#e3d9f6", fontSize: "13px", lineHeight: 1.5 }}>{visibleDetails}</div>
        <details open style={{ marginTop: "12px", border: "1px solid rgba(196, 171, 255, .22)", borderRadius: "10px", padding: "12px", background: "#0c0913" }}>
          <summary style={{ cursor: "pointer", color: "#d8c9ff", fontSize: "13px", fontWeight: 600 }}>Technical diagnostics (visible for support)</summary>
          <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", maxHeight: "280px", overflow: "auto", color: "#e3d9f6", fontSize: "11px", lineHeight: 1.5, marginBottom: 0 }}>{error?.stack || "The browser did not expose a component stack. Use Copy error details to retrieve the available diagnostic message."}</pre>
        </details>
        {copyStatus && <p role="status" aria-live="polite" style={{ color: "#d8c9ff", fontSize: "13px", lineHeight: 1.5 }}>{copyStatus}</p>}
        {showCopyFallback && (
          <textarea
            aria-label="Copyable workspace error details"
            readOnly
            value={details}
            onFocus={(event) => event.currentTarget.select()}
            rows={8}
            style={{ boxSizing: "border-box", width: "100%", marginTop: "10px", padding: "10px", borderRadius: "8px", border: "1px solid rgba(196, 171, 255, .35)", background: "#0c0913", color: "#f4efff", fontSize: "12px", lineHeight: 1.5 }}
          />
        )}
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginTop: "18px" }}>
          <button onClick={() => reset()} style={buttonStyle}>Try again</button>
          <button onClick={copyDetails} style={secondaryButtonStyle}>Copy error details</button>
          <a href="/login" style={{ color: "#c7b3f4", alignSelf: "center" }}>Back to sign in</a>
        </div>
      </section>
    </main>
  );
}

const buttonStyle = { border: 0, borderRadius: "10px", padding: "11px 16px", background: "#b9a0ef", color: "#170f25", fontWeight: 700 };
const secondaryButtonStyle = { border: "1px solid rgba(196, 171, 255, .35)", borderRadius: "10px", padding: "11px 16px", background: "transparent", color: "#f4efff" };
