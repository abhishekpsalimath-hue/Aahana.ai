"use client";
import { useCallback, useEffect, useState } from "react";
import styles from "./shield.module.css";

export default function ShieldReviewerPanel({ assessmentId }) {
  const [viewerId, setViewerId] = useState("");
  const [authorizations, setAuthorizations] = useState([]);
  const [assignedAssessments, setAssignedAssessments] = useState([]);
  const [selectedAssessment, setSelectedAssessment] = useState("");
  const [evidence, setEvidence] = useState([]);
  const [verificationHistory, setVerificationHistory] = useState([]);
  const [reviewerId, setReviewerId] = useState("");
  const [authorizationNote, setAuthorizationNote] = useState("");
  const [verificationNotes, setVerificationNotes] = useState({});
  const [message, setMessage] = useState("Loading reviewer access…");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const [grantResponse, assessmentResponse] = await Promise.all([
      fetch("/api/shield/reviewers"),
      fetch("/api/shield/assessments"),
    ]);
    const [grantData, assessmentData] = await Promise.all([grantResponse.json(), assessmentResponse.json()]);
    if (!grantResponse.ok || !assessmentResponse.ok) throw new Error(grantData.error || assessmentData.error || "Reviewer access is unavailable.");
    setViewerId(grantData.viewerId || "");
    setAuthorizations(grantData.authorizations || []);
    setAssignedAssessments(assessmentData.reviewerAssignments || []);
    if (!selectedAssessment && assessmentData.reviewerAssignments?.length) {
      setSelectedAssessment(assessmentData.reviewerAssignments[0].id);
    }
    return { grants: grantData.authorizations || [], assignments: assessmentData.reviewerAssignments || [] };
  }, [selectedAssessment]);

  useEffect(() => {
    let active = true;
    Promise.all([fetch("/api/shield/reviewers"), fetch("/api/shield/assessments")])
      .then(async ([grants, assessments]) => {
        const [g, a] = await Promise.all([grants.json(), assessments.json()]);
        if (!grants.ok || !assessments.ok) throw new Error(g.error || a.error || "Reviewer access is unavailable.");
        if (!active) return;
        setViewerId(g.viewerId || "");
        setAuthorizations(g.authorizations || []);
        setAssignedAssessments(a.reviewerAssignments || []);
        if (a.reviewerAssignments?.length) setSelectedAssessment(a.reviewerAssignments[0].id);
        setMessage("Reviewer access loaded. Independent verification is available only for active assignments.");
      }).catch(error => { if (active) setMessage(error.message || "Reviewer access unavailable."); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const historyAssessmentId = selectedAssessment || assessmentId;
    if (!historyAssessmentId) { setVerificationHistory([]); return; }
    let active = true;
    fetch("/api/shield/history?assessmentId=" + encodeURIComponent(historyAssessmentId))
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load verification history.");
        if (active) setVerificationHistory(data.events || []);
      }).catch(error => { if (active) setMessage(error.message || "Could not load verification history."); });
    return () => { active = false; };
  }, [selectedAssessment, assessmentId]);

  useEffect(() => {
    if (!selectedAssessment) { setEvidence([]); return; }
    let active = true;
    fetch("/api/shield/evidence?assessmentId=" + encodeURIComponent(selectedAssessment))
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load assigned evidence.");
        if (active) setEvidence(data.reviews || []);
      }).catch(error => { if (active) setMessage(error.message || "Could not load evidence."); });
    return () => { active = false; };
  }, [selectedAssessment]);

  const currentGrants = authorizations.filter(item => item.assessment_id === assessmentId && item.owner_id === viewerId);
  const assigned = assignedAssessments.filter(item => authorizations.some(grant =>
    grant.assessment_id === item.id && grant.reviewer_id === viewerId && !grant.revoked_at
  ));

  async function authorizeReviewer(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/shield/reviewers", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assessmentId, reviewerId: reviewerId.trim(), authorizationNote: authorizationNote.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not authorize reviewer.");
      setReviewerId(""); setAuthorizationNote("");
      await refresh();
      setMessage("Reviewer authorized. Share the assessment ID with the reviewer; they must sign in using the authorized account.");
    } catch (error) { setMessage(error.message || "Could not authorize reviewer."); }
    finally { setBusy(false); }
  }

  async function revokeReviewer(id) {
    setBusy(true);
    try {
      const response = await fetch("/api/shield/reviewers", {
        method: "DELETE", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assessmentId, reviewerId: id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not revoke reviewer.");
      await refresh();
      setMessage(data.revoked ? "Reviewer authorization revoked." : "No active authorization was found.");
    } catch (error) { setMessage(error.message || "Could not revoke reviewer."); }
    finally { setBusy(false); }
  }

  async function verifyEvidence(review) {
    const note = (verificationNotes[review.id] || "").trim();
    if (!note) { setMessage("A verification note is required."); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/shield/verify", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ evidenceReviewId: review.id, verificationNote: note }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Independent verification was rejected.");
      setVerificationNotes(current => ({ ...current, [review.id]: "" }));
      const evidenceResponse = await fetch("/api/shield/evidence?assessmentId=" + encodeURIComponent(selectedAssessment));
      const evidenceData = await evidenceResponse.json();
      if (evidenceResponse.ok) setEvidence(evidenceData.reviews || []);
      const historyResponse = await fetch("/api/shield/history?assessmentId=" + encodeURIComponent(selectedAssessment));
      const historyData = await historyResponse.json();
      if (historyResponse.ok) setVerificationHistory(historyData.events || []);
      setMessage("Independent verification recorded in the immutable audit history.");
    } catch (error) { setMessage(error.message || "Could not record verification."); }
    finally { setBusy(false); }
  }

  return <section className={styles.reviewerPanel}>
    <div className={styles.reviewerHeading}>
      <div><small>INDEPENDENT REVIEW</small><h2>Reviewer access & verification</h2><p>Only a separately authenticated account with an active assessment-specific grant can independently verify evidence.</p></div>
      <span className={styles.reviewerStatus}>OWNER-CONTROLLED</span>
    </div>
    {assessmentId && <div className={styles.reviewerOwner}>
      <b>Authorize a reviewer for this assessment</b>
      <form onSubmit={authorizeReviewer}>
        <label>Reviewer account UUID<input value={reviewerId} onChange={event => setReviewerId(event.target.value)} placeholder="Supabase user UUID" required /></label>
        <label>Authorization note<input value={authorizationNote} onChange={event => setAuthorizationNote(event.target.value)} maxLength={1000} placeholder="Why this reviewer is authorized" required /></label>
        <button type="submit" disabled={busy}>{busy ? "Saving…" : "Authorize reviewer"}</button>
      </form>
      <div className={styles.reviewerGrantList}>
        {currentGrants.length ? currentGrants.map(grant => <div key={grant.id}><span><b>{grant.reviewer_id}</b><small>{grant.revoked_at ? "Revoked" : "Active"} · {grant.authorization_note}</small></span>{!grant.revoked_at && <button type="button" disabled={busy} onClick={() => revokeReviewer(grant.reviewer_id)}>Revoke</button>}</div>) : <p>No reviewer grants for this assessment.</p>}
      </div>
    </div>}
    <div className={styles.reviewerAssigned}>
      <b>Your reviewer assignments</b>
      {assigned.length ? <>
        <label>Assigned assessment<select value={selectedAssessment} onChange={event => setSelectedAssessment(event.target.value)}>{assigned.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
        {evidence.length ? evidence.map(review => <article key={review.id}>
          <div><b>{review.control_id}</b><small>{review.review_status.replaceAll("_"," ")} · {review.evidence_classification.replaceAll("_"," ")}</small><p>{review.evidence_reference || "No evidence reference supplied."}</p></div>
          {review.evidence_classification !== "independently_verified" && <><textarea value={verificationNotes[review.id] || ""} onChange={event => setVerificationNotes(current => ({ ...current, [review.id]: event.target.value }))} maxLength={2000} placeholder="Describe what you independently checked…" /><button type="button" disabled={busy} onClick={() => verifyEvidence(review)}>Record independent verification</button></>}
          {review.evidence_classification === "independently_verified" && <span className={styles.reviewerVerified}>Independently verified</span>}
        </article>) : <p>No evidence reviews are available for this assessment yet.</p>}
      </> : <p>No active reviewer assignments are linked to this account.</p>}
    </div>
    <div className={styles.reviewerHistory}>
      <b>Verification audit history</b>
      {verificationHistory.length ? verificationHistory.slice(0, 12).map(event => <article key={event.id}>
        <span><b>{event.action.replaceAll("_", " ")}</b><small>{new Date(event.created_at).toLocaleString()} · verifier {event.verifier_id}</small></span>
        <p>{event.verification_note}</p>
      </article>) : <p>No independent verification events recorded for this assessment.</p>}
    </div>
    <p className={styles.reviewerMessage} role="status" aria-live="polite">{message}</p>
    <small className={styles.reviewerDisclaimer}>Independent verification records reviewer attestation and its evidence snapshot. It does not constitute an automated scan or guarantee of system security.</small>
  </section>;
}
