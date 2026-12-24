"use client";

import { useMemo, useRef, useState } from "react";

const LANGUAGES = [
  { code: "en-US", label: "English", greeting: "Hello. Let's practise speaking clearly." },
  { code: "kn-IN", label: "Kannada", greeting: "ನಮಸ್ಕಾರ. ಮಾತನಾಡುವ ಅಭ್ಯಾಸ ಮಾಡೋಣ." },
  { code: "hi-IN", label: "Hindi", greeting: "नमस्ते। आइए बोलने का अभ्यास करें।" },
  { code: "ta-IN", label: "Tamil", greeting: "வணக்கம். பேசிப் பழகுவோம்." },
  { code: "te-IN", label: "Telugu", greeting: "నమస్కారం. మాట్లాడటం సాధన చేద్దాం." },
  { code: "ml-IN", label: "Malayalam", greeting: "നമസ്കാരം. സംസാരിച്ച് പരിശീലിക്കാം." },
  { code: "mr-IN", label: "Marathi", greeting: "नमस्कार. चला, बोलण्याचा सराव करूया." },
  { code: "bn-IN", label: "Bengali", greeting: "নমস্কার। চলুন কথা বলার অনুশীলন করি।" },
  { code: "es-ES", label: "Spanish", greeting: "Hola. Vamos a practicar cómo hablar." },
  { code: "fr-FR", label: "French", greeting: "Bonjour. Pratiquons la conversation." },
  { code: "de-DE", label: "German", greeting: "Hallo. Lass uns sprechen üben." },
  { code: "ja-JP", label: "Japanese", greeting: "こんにちは。会話を練習しましょう。" },
  { code: "ko-KR", label: "Korean", greeting: "안녕하세요. 말하기를 연습해 봐요." },
  { code: "zh-CN", label: "Mandarin", greeting: "你好。我们来练习口语吧。" },
  { code: "ar-SA", label: "Arabic", greeting: "مرحباً. لنتدرب على المحادثة." },
];

export default function LinguaPage() {
  const [language, setLanguage] = useState("en-US");
  const [practiceText, setPracticeText] = useState("");
  const [transcript, setTranscript] = useState("");
  const [status, setStatus] = useState("Choose a language and start speaking.");
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);
  const selectedLanguage = useMemo(() => LANGUAGES.find((item) => item.code === language) || LANGUAGES[0], [language]);

  function startListening() {
    if (typeof window === "undefined") return;
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setStatus("Speech recognition is not supported in this browser. You can still type and listen to phrases.");
      return;
    }
    recognitionRef.current?.stop();
    const recognition = new SpeechRecognition();
    recognition.lang = language;
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      const text = Array.from(event.results).map((result) => result[0]?.transcript || "").join(" ");
      setTranscript(text);
    };
    recognition.onerror = (event) => setStatus(event.error === "not-allowed" ? "Microphone permission was denied." : "Speech capture ended. You can try again.");
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setTranscript("");
    setStatus("Listening… speak naturally.");
    setListening(true);
    recognition.start();
  }

  function stopListening() {
    recognitionRef.current?.stop();
    setListening(false);
    setStatus("Listening stopped.");
  }

  function speakPhrase(value) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setStatus("Speech playback is not supported in this browser.");
      return;
    }
    const phrase = value.trim();
    if (!phrase) {
      setStatus("Enter a phrase first, or use the sample greeting.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(phrase);
    utterance.lang = language;
    utterance.rate = 0.88;
    utterance.onstart = () => setStatus("Playing pronunciation…");
    utterance.onend = () => setStatus("Ready for your next practice round.");
    utterance.onerror = () => setStatus("Audio playback could not start on this device.");
    window.speechSynthesis.speak(utterance);
  }

  return (
    <main style={{ minHeight: "100vh", padding: "clamp(22px, 5vw, 64px)", color: "#f6f1ff", background: "radial-gradient(ellipse at 50% 0%, #35245b 0%, #100c1d 48%, #08070d 100%)" }}>
      <div style={{ maxWidth: 920, margin: "0 auto" }}>
        <a href="/home" style={{ color: "#cdb9ff", textDecoration: "none", fontSize: 14 }}>← Aahana workspace</a>
        <p style={{ margin: "42px 0 8px", letterSpacing: ".22em", color: "#bda4ff", fontSize: 11, fontWeight: 700 }}>AAHANA · LANGUAGE STUDIO</p>
        <h1 style={{ margin: 0, fontSize: "clamp(42px, 8vw, 76px)", lineHeight: 1, letterSpacing: "-.055em", fontWeight: 650 }}>Lingua<span style={{ color: "#b99cff" }}>.</span></h1>
        <p style={{ maxWidth: 580, color: "#c5bdd5", fontSize: 17, lineHeight: 1.65, margin: "20px 0 34px" }}>A personal space to practise languages through speaking, listening and repetition. Start with your voice; build confidence one conversation at a time.</p>
        <section style={{ border: "1px solid #ffffff22", background: "#ffffff0b", borderRadius: 26, padding: "clamp(20px, 4vw, 34px)", boxShadow: "0 28px 90px #0006", backdropFilter: "blur(18px)" }}>
          <label htmlFor="lingua-language" style={{ display: "block", color: "#c8b8ee", fontSize: 12, marginBottom: 10 }}>PRACTICE LANGUAGE</label>
          <select id="lingua-language" value={language} onChange={(event) => { setLanguage(event.target.value); setStatus("Language changed. Start a new practice round."); }} style={{ width: "100%", maxWidth: 360, padding: "13px 15px", borderRadius: 12, color: "#fff", background: "#211a32", border: "1px solid #ffffff2b", fontSize: 15 }}>
            {LANGUAGES.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}
          </select>
          <div style={{ margin: "28px 0 22px", padding: 22, borderRadius: 18, background: "linear-gradient(130deg,#8d66d52a,#ffffff08)", border: "1px solid #c4a8ff30" }}>
            <div style={{ color: "#bda4ff", fontSize: 11, letterSpacing: ".16em", marginBottom: 12 }}>SAY IT ALOUD</div>
            <p style={{ fontSize: "clamp(20px, 4vw, 28px)", lineHeight: 1.45, margin: "0 0 18px" }}>{selectedLanguage.greeting}</p>
            <button type="button" onClick={() => speakPhrase(selectedLanguage.greeting)} style={{ border: 0, borderRadius: 999, padding: "11px 17px", color: "#160f24", background: "#d5c2ff", fontWeight: 700, cursor: "pointer" }}>▶ Listen to pronunciation</button>
          </div>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
            {!listening ? <button type="button" onClick={startListening} style={{ border: 0, borderRadius: 999, padding: "14px 22px", color: "#160f24", background: "#b99cff", fontWeight: 750, cursor: "pointer" }}>● Start speaking</button> : <button type="button" onClick={stopListening} style={{ border: "1px solid #ffb9c4", borderRadius: 999, padding: "14px 22px", color: "#ffdce2", background: "#6c2538", fontWeight: 700, cursor: "pointer" }}>Stop listening</button>}
            <span role="status" aria-live="polite" style={{ color: "#c7bdd8", fontSize: 13 }}>{status}</span>
          </div>
          <div style={{ marginTop: 22 }}>
            <label htmlFor="lingua-transcript" style={{ display: "block", color: "#c8b8ee", fontSize: 12, marginBottom: 9 }}>YOUR SPEECH TRANSCRIPT</label>
            <textarea id="lingua-transcript" readOnly value={transcript} placeholder="Your recognised speech will appear here…" rows={3} style={{ boxSizing: "border-box", width: "100%", resize: "vertical", borderRadius: 14, padding: 15, color: "#f5f0ff", background: "#0b0912a8", border: "1px solid #ffffff20", font: "inherit", lineHeight: 1.5 }} />
          </div>
          <div style={{ marginTop: 24 }}>
            <label htmlFor="lingua-phrase" style={{ display: "block", color: "#c8b8ee", fontSize: 12, marginBottom: 9 }}>TYPE A PHRASE TO HEAR IT</label>
            <textarea id="lingua-phrase" value={practiceText} onChange={(event) => setPracticeText(event.target.value)} placeholder="Write a word, sentence or phrase…" rows={2} style={{ boxSizing: "border-box", width: "100%", resize: "vertical", borderRadius: 14, padding: 15, color: "#f5f0ff", background: "#0b0912a8", border: "1px solid #ffffff20", font: "inherit", lineHeight: 1.5 }} />
            <button type="button" onClick={() => speakPhrase(practiceText)} style={{ marginTop: 12, border: "1px solid #c4a8ff66", borderRadius: 999, padding: "11px 17px", color: "#e6d9ff", background: "transparent", fontWeight: 650, cursor: "pointer" }}>Hear my phrase</button>
          </div>
          <div style={{ marginTop: 34 }}>
            <div style={{ color: "#bda4ff", fontSize: 11, letterSpacing: ".18em", marginBottom: 14 }}>YOUR LEARNING SPACE</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))", gap: 10 }}>
              {["Speaking", "Lessons", "Vocabulary", "Grammar", "Listening", "Writing", "Roleplay", "Progress"].map((name) => (
                <div key={name} style={{ border: "1px solid #ffffff1b", background: "#ffffff08", borderRadius: 13, padding: "15px 14px" }}>
                  <div style={{ color: "#eee6ff", fontWeight: 650 }}>{name}</div>
                  <div style={{ color: "#9c91ad", fontSize: 11, marginTop: 6 }}>{name === "Speaking" || name === "Listening" ? "Starter tools available" : "Coming in the next build"}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
        <p style={{ color: "#8f879e", fontSize: 12, lineHeight: 1.6, marginTop: 18 }}>Voice capture and pronunciation use your browser and device speech services. Recognition availability and voice quality vary by browser and language. AI conversation, correction and progress tracking are not connected in this first mode.</p>
      </div>
    </main>
  );
}
