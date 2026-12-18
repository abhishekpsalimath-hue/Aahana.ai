"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AstronautCompanion from "../astronaut-companion";
import { createClient } from "@/lib/supabase/client";
import { resolveAuthSubmissionError } from "@/lib/auth/auth-submission-error.mjs";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [launching, setLaunching] = useState(false);
  const [astronautReaction, setAstronautReaction] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [mode, setMode] = useState("signin");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [signupCooldown, setSignupCooldown] = useState(0);
  const [canResendConfirmation, setCanResendConfirmation] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("error") === "auth_callback") {
      setMessage("That confirmation or reset link may have expired or already been used. Request a fresh email link and try again.");
    }
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const timer = setTimeout(() => setResendCooldown(seconds => Math.max(0, seconds - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (signupCooldown <= 0) return undefined;
    const timer = setTimeout(() => setSignupCooldown(seconds => Math.max(0, seconds - 1)), 1000);
    return () => clearTimeout(timer);
  }, [signupCooldown]);

  async function submit(event) {
    event.preventDefault();
    if (busy || (mode === "signup" && signupCooldown > 0)) return;
    setBusy(true);
    setMessage("");
    setCanResendConfirmation(false);
    try {
      const supabase = createClient();
      const normalizedEmail = email.trim().toLowerCase();
      const result = mode === "signin"
        ? await supabase.auth.signInWithPassword({ email: normalizedEmail, password })
        : await supabase.auth.signUp({
            email: normalizedEmail,
            password,
            options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
          });

      if (result.error) {
        const authError = resolveAuthSubmissionError(mode, result.error);
        if (authError?.cooldownSeconds) setSignupCooldown(authError.cooldownSeconds);
        setMessage(authError?.message || "We couldn't complete that request. Please try again.");
        if (mode === "signin") setAstronautReaction("nope");
        setCanResendConfirmation(Boolean(authError?.canResendConfirmation));
      } else if (mode === "signup" && !result.data.session) {
        setSignupCooldown(60);
        setMessage("Your signup request was received. Check your inbox and spam folder for the confirmation email.");
        setCanResendConfirmation(true);
        setResendCooldown(60);
      } else if (mode === "signin") {
        setAstronautReaction("");
        // Verify the browser has persisted the Supabase session before leaving login.
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
        if (sessionError || !sessionData.session) {
          setMessage("Your sign-in was accepted, but the session could not be confirmed in this browser. Please try again.");
        } else {
          // Use a full document navigation so the server receives the latest auth cookies.
          setLaunching(true);
          window.setTimeout(() => window.location.assign("/"), 1150);
        }
      } else {
        window.location.assign("/");
      }
    } catch {
      setMessage("Connection problem. Check your internet connection and try again.");
      setAstronautReaction("signal");
    } finally {
      setBusy(false);
    }
  }

  async function resendConfirmation() {
    if (resending || resendCooldown > 0 || !email.trim()) return;
    setResending(true);
    setMessage("");
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: email.trim().toLowerCase(),
        options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
      });
      if (error) {
        if (error.status === 429 || error.code === "over_email_send_rate_limit") {
          setResendCooldown(60);
          setMessage("Please wait 60 seconds before requesting another email. Check your inbox and spam folder first.");
        } else {
          setMessage("We couldn't send a new link right now. Please try again in a moment.");
        }
      } else {
        setResendCooldown(60);
        setMessage("If this address has a pending confirmation, a fresh link is on its way. Check your inbox and spam folder.");
        setCanResendConfirmation(false);
      }
    } catch {
      setMessage("Connection problem. Please check your internet and try again.");
    } finally {
      setResending(false);
    }
  }

  return (
    <main
      className="auth-shell auth-chaos"
      onPointerMove={(event) => {
        const bounds = event.currentTarget.getBoundingClientRect();
        const x = ((event.clientX - bounds.left) / Math.max(1, bounds.width) - 0.5) * 18;
        const y = ((event.clientY - bounds.top) / Math.max(1, bounds.height) - 0.5) * 14;
        event.currentTarget.style.setProperty("--auth-pointer-x", `${x}px`);
        event.currentTarget.style.setProperty("--auth-pointer-y", `${y}px`);
      }}
    >
      <div className="auth-universe" aria-hidden="true">
        <span className="auth-nebula auth-nebula-one" />
        <span className="auth-nebula auth-nebula-two" />
        <span className="auth-galaxy" />
        <span className="auth-orbit auth-orbit-one" />
        <span className="auth-orbit auth-orbit-two" />
        <span className="auth-planet auth-planet-one" />
        <span className="auth-planet auth-planet-two" />
      </div>
      <AstronautCompanion variant="login" passwordProgress={password.length} launching={launching} showPassword={showPassword} reaction={astronautReaction} />
      <div className="auth-chaos-grid">
        <section className="auth-showcase" aria-label="Aahana introduction">
          <Link className="brand auth-brand" href="/"><span className="brand-word">Aahana</span><span className="brand-ai">AI</span></Link>
          <div className="auth-live-pill"><span className="auth-live-dot" /> THE UNIVERSE IS QUESTIONING ITSELF</div>
          <div className="auth-showcase-copy">
            <p className="auth-kicker">YOUR BRAIN CALLED. IT WANTS A BETTER WI-FI.</p>
            <h1>Big ideas.<br /><em>Zero</em> boring logins.</h1>
            <p className="auth-showcase-lead">A little cosmic chaos. A lot of intelligence. Your personal universe is one sign-in away.</p>
          </div>
          <div className="auth-orbit-stage" aria-hidden="true">
            <div className="auth-stage-ring auth-stage-ring-a" />
            <div className="auth-stage-ring auth-stage-ring-b" />
            <div className="auth-stage-planet"><span /></div>
            <div className="auth-stage-moon" />
            <div className="auth-stage-comet">✦</div>
            <div className="auth-stage-caption">MISSION CONTROL: YOUR MIND</div>
            <div className="auth-floating-note auth-note-one">Overthinking? We call that brainstorming.</div>
            <div className="auth-floating-note auth-note-two">Earth called. You missed the meeting.</div>
          </div>
          <div className="auth-showcase-foot"><span>✳ THINK DIFFERENTLY</span><span>✳ STAY CURIOUS</span><span>✳ BE A LITTLE WEIRD</span></div>
        </section>

        <section className="auth-card auth-chaos-card">
          <div className="auth-card-topline"><span>✦ PORTAL ACCESS</span><span className="auth-secure">● SECURE-ish. VERY SECURE.</span></div>
          <div className="auth-mobile-brand"><Link className="brand auth-brand" href="/"><span className="brand-word">Aahana</span><span className="brand-ai">AI</span></Link></div>
          <div className="auth-form-intro">
            <div className="auth-form-emoji" aria-hidden="true">{mode === "signin" ? "🛸" : "👽"}</div>
            <div className="eyebrow"><span /> {mode === "signin" ? "WELCOME BACK, EARTHLING" : "NEW LIFE-FORM DETECTED"}</div>
            <h2>{mode === "signin" ? "You again. Excellent." : "Come on in, legend."}</h2>
            <p className="auth-copy">{mode === "signin" ? "Your universe missed you. The stars were being dramatic." : "Let's get your corner of the universe set up. No paperwork from aliens. Promise."}</p>
          </div>
          <form className="auth-form" onSubmit={submit}>
            <label htmlFor="email">Your email coordinates</label>
            <input id="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck="false" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@somewhere.in.the.universe" />
            <label htmlFor="password">Secret launch code</label>
            {mode === "signin" && <div className="auth-inline-link"><Link href="/forgot-password">Forgot password? Happens to the best astronauts.</Link></div>}
            <div className="password-field">
              <input id="password" type={showPassword ? "text" : "password"} autoComplete={mode === "signin" ? "current-password" : "new-password"} minLength={mode === "signup" ? 8 : undefined} required value={password} onChange={e => { setPassword(e.target.value); setAstronautReaction(""); }} placeholder={mode === "signup" ? "8+ characters. Make it mysterious." : "Shhh… it's a secret"} />
              <button className="password-toggle" type="button" onClick={() => { setShowPassword(value => !value); setAstronautReaction(showPassword ? "" : "peek"); }} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}>{showPassword ? "Hide" : "Show"}</button>
            </div>
            {mode === "signup" && <p className="auth-copy auth-password-hint">At least 8 characters. Your cat's name plus 123 is not a strategy.</p>}
            {message && <p className="auth-message" role="status" aria-live="polite">{message}</p>}
            {canResendConfirmation && <button className="auth-text-action" type="button" onClick={resendConfirmation} disabled={resending || resendCooldown > 0 || !email.trim()}>{resending ? "Sending link…" : resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend confirmation email"}</button>}
            <button className="auth-submit" type="submit" disabled={busy || launching || (mode === "signup" && signupCooldown > 0)}>
              <span>{launching ? "3… 2… 1… LIFTOFF!" : busy ? "Calibrating the spaceship…" : mode === "signin" ? "Beam me into Aahana" : signupCooldown > 0 ? `Try again in ${signupCooldown}s` : "Create my universe"}</span><span aria-hidden="true">↗</span>
            </button>
          </form>
          <p className="auth-switch">{mode === "signin" ? "First time in this galaxy?" : "Already have a spaceship?"} <button type="button" onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setMessage(""); setShowPassword(false); setSignupCooldown(0); setCanResendConfirmation(false); setResendCooldown(0); }}>{mode === "signin" ? "Create an account" : "Sign in"}</button></p>
          <div className="auth-bottom-note"><span>✦</span> Your data stays yours. Our aliens have signed an NDA.</div>
        </section>
      </div>
      <footer className="auth-chaos-footer"><span>MADE OF STARDUST & QUESTIONABLE CURIOSITY</span><span>© AAHANA AI · BUILT FOR CURIOUS MINDS</span></footer>
    </main>
  );
}
