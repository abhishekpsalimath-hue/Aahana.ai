"use client";
import { useEffect, useMemo, useState } from "react";
import styles from "./shield.module.css";
import AahanaUniverseEnvironment from "@/components/aahana-universe-environment";
import { SECURITY_CONTROLS as controls, SECURITY_CONTROL_GROUPS as groups, getReviewSummary, updateEvidenceReview, getEvidenceReviewSummary } from "@/lib/shield/security-controls.mjs";
import { createAssessmentRecord } from "@/lib/shield/assessment-scope.mjs";
import ShieldReviewerPanel from "./reviewer-panel";

const suggestedExpiry = new Date(Date.now() + 7 * 86400000).toISOString().slice(0,10);

export default function ShieldWorkspace(){
 const [reviews,setReviews]=useState({});
 const [dirtyEvidenceIds,setDirtyEvidenceIds]=useState([]);
 const [savingEvidence,setSavingEvidence]=useState(false);
 const [assessmentId,setAssessmentId]=useState(null);
 const [assessmentHistory,setAssessmentHistory]=useState([]);
 const [persistenceMessage,setPersistenceMessage]=useState("Loading secure assessment history…");
 useEffect(()=>{let cancelled=false;(async()=>{try{const response=await fetch("/api/shield/assessments");if(!response.ok)throw new Error("Sign in to save Shield assessments.");const data=await response.json();if(cancelled)return;const latest=data.assessments?.[0];setAssessmentHistory(data.assessments||[]);if(latest){setAssessmentId(latest.id);const evidenceResponse=await fetch("/api/shield/evidence?assessmentId="+encodeURIComponent(latest.id));if(!evidenceResponse.ok)throw new Error("Could not load evidence history.");const evidenceData=await evidenceResponse.json();if(cancelled)return;const mapped={};for(const item of evidenceData.reviews||[])mapped[item.control_id]={status:item.review_status==="evidence_present"?"evidence-present":item.review_status==="gap_found"?"gap-found":"not-reviewed",note:item.evidence_reference||"",remediationOwner:item.remediation_owner||"",dueDate:item.due_date||"",classification:item.evidence_classification};setReviews(mapped);setDirtyEvidenceIds([]);setPersistenceMessage("Assessment history loaded · "+data.assessments.length+" saved assessments.");}else{setPersistenceMessage("No saved assessment yet. Submit an authorized scope to create one.");}}catch(error){if(!cancelled)setPersistenceMessage(error.message||"Shield history unavailable.");}})();return()=>{cancelled=true;}},[]);
 const done=useMemo(()=>Object.entries(reviews).filter(([,review])=>review.status==="evidence-present"||review.status==="gap-found").map(([id])=>id),[reviews]);
 const [filter,setFilter]=useState("All controls");
 const [selected,setSelected]=useState("mfa");
 const [showPlan,setShowPlan]=useState(false);
 const [authorized,setAuthorized]=useState(false);
 const [authorizationNote,setAuthorizationNote]=useState("");
 const [assets,setAssets]=useState("");
 const [expiresOn,setExpiresOn]=useState(suggestedExpiry);
 const [scopeResult,setScopeResult]=useState(null);
 const summary=useMemo(()=>getReviewSummary(done),[done]);
 const evidenceSummary=useMemo(()=>getEvidenceReviewSummary(reviews),[reviews]);
 const progress=summary.percentage;
 const visible=useMemo(()=>filter==="All controls"?controls:controls.filter(x=>x.group===filter),[filter]);
 const active=controls.find(x=>x.id===selected)||controls[0];
 const activeReview=reviews[active.id]||{status:"not-reviewed",note:"",remediationOwner:"",dueDate:""};
 function updateReview(status,note,remediationOwner=activeReview.remediationOwner||"",dueDate=activeReview.dueDate||""){
  if(activeReview.classification==="independently_verified"){setPersistenceMessage("Independently verified evidence is locked. Add a new assessment to submit changed evidence.");return;}
  const result=updateEvidenceReview(reviews,active.id,{status,note,remediationOwner,dueDate});
  if(result.ok){setReviews(result.reviews);setDirtyEvidenceIds(current=>current.includes(active.id)?current:[...current,active.id]);setPersistenceMessage(assessmentId?"Unsaved evidence changes · save this review to persist it.":"Create an assessment before saving evidence.");}
 }
 async function saveEvidenceReview(){
  if(!assessmentId){setPersistenceMessage("Create an assessment before saving evidence.");return;}
  if(activeReview.classification==="independently_verified"){setPersistenceMessage("Independently verified evidence is locked.");return;}
  setSavingEvidence(true);
  try{
   const response=await fetch("/api/shield/evidence",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({assessmentId,controlId:active.id,reviewStatus:activeReview.status==="evidence-present"?"evidence_present":activeReview.status==="gap-found"?"gap_found":"not_reviewed",evidenceReference:activeReview.note||"",remediationOwner:activeReview.remediationOwner||"",dueDate:activeReview.dueDate||null})});
   const data=await response.json();
   if(!response.ok)throw new Error(data.error||"Save failed");
   setDirtyEvidenceIds(current=>current.filter(id=>id!==active.id));
   setPersistenceMessage("Evidence review saved · self-attested, not independently verified.");
  }catch(error){setPersistenceMessage(error.message||"Could not save evidence review.");}
  finally{setSavingEvidence(false);}
 }
 async function loadAssessment(id){setAssessmentId(id);try{const response=await fetch("/api/shield/evidence?assessmentId="+encodeURIComponent(id));const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not load assessment.");const mapped={};for(const item of data.reviews||[])mapped[item.control_id]={status:item.review_status==="evidence_present"?"evidence-present":item.review_status==="gap_found"?"gap-found":"not-reviewed",note:item.evidence_reference||"",remediationOwner:item.remediation_owner||"",dueDate:item.due_date||"",classification:item.evidence_classification};setReviews(mapped);setDirtyEvidenceIds([]);setPersistenceMessage("Loaded saved assessment evidence.");}catch(error){setPersistenceMessage(error.message||"Could not load assessment history.");}}
 function submitScope(event){
  event.preventDefault();
  const scope={
   authorized,
   authorizationNote,
   assets:assets.split(/[\n,]+/).map(value=>value.trim()).filter(Boolean),
   expiresAt:expiresOn?new Date(expiresOn+"T23:59:59.000Z").toISOString():"",
  };
  const result=createAssessmentRecord(scope,{assessmentId:"local-scope-review"});setScopeResult(result);if(result.ok){fetch("/api/shield/assessments",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({title:"Shield assessment · "+new Date().toLocaleDateString(),scope,authorizationNote,authorizationExpiresAt:expiresOn})}).then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.error||"Assessment save failed");setAssessmentId(data.assessment.id);setAssessmentHistory(current=>[data.assessment,...current]);setReviews({});setDirtyEvidenceIds([]);setPersistenceMessage("New assessment saved. Evidence reviews will be stored against this assessment.");}).catch(error=>setPersistenceMessage(error.message||"Could not save assessment."));}
 }
 return <main className={styles.page}>
  <AahanaUniverseEnvironment />
  <header className={styles.top}><a className={styles.brand} href="/"><b>a</b>Aahana <i>Shield</i></a><div><span>AUTHENTICATED · OWNER-ATTESTED REVIEWS</span><a href="/">Back to Aahana</a></div></header>
  <section className={styles.hero}><div><small>● SECURITY & DATA PROTECTION</small><h1>Protect what <em>matters.</em></h1><p>A practical view of security work — with ownership, evidence and recovery built in.</p></div><aside><b>CLARITY OVER FALSE CONFIDENCE</b><span>This workspace does not scan systems or verify live security settings.</span></aside></section>
  <section className={styles.overview}><div className={styles.progressCard}><div className={styles.between}><div><small>READINESS CHECKLIST</small><h2>Your control review</h2></div><span className={styles.tag}>PERSISTENT ASSESSMENT</span></div><div className={styles.evidenceCounts}><span><b>{evidenceSummary.evidencePresent}</b> evidence located</span><span><b>{evidenceSummary.gapsFound}</b> gaps identified</span><span><b>{evidenceSummary.remediationAssigned}</b> gaps with an owner/date</span><span><b>{evidenceSummary.notReviewed}</b> not reviewed</span></div><div className={styles.progressLine}><div><b>{summary.reviewedCount}<small> / {summary.totalCount}</small></b><span>controls marked reviewed</span></div><strong>{progress}%</strong></div><div className={styles.track} role="progressbar" aria-label="Security controls marked reviewed" aria-valuemin={0} aria-valuemax={summary.totalCount} aria-valuenow={summary.reviewedCount}><i style={{width:progress+"%"}} /></div><p>Progress reflects the current self-attestation review; save edits to persist them. It is not a security score or scan result.</p><p role="status" aria-live="polite">{persistenceMessage} · {assessmentHistory.length} historical assessment(s)</p>{assessmentHistory.length>0&&<label className={styles.historyPicker}>ASSESSMENT HISTORY<select aria-label="Load previous Shield assessment" value={assessmentId||""} onChange={event=>loadAssessment(event.target.value)}>{assessmentHistory.map(item=><option key={item.id} value={item.id}>{item.title} · {new Date(item.created_at).toLocaleDateString()}</option>)}</select></label>}</div><div className={styles.priority}><small>START HERE</small><h3>Close the highest-impact gaps first.</h3><p>Prioritise identity, recoverability and sensitive data before adding more tools.</p><p><b>{summary.highPriorityRemaining}</b> high-priority controls remain unreviewed.</p><button onClick={()=>{setFilter("All controls");setSelected("mfa");}}>Review priority controls ↗</button></div></section>
  <section className={styles.scope}>
   <div><small>AUTHORIZED ASSET SCOPE</small><h2>Declare what you own or may assess.</h2><p>This records an explicit, time-limited authorization statement. It does not verify ownership and does not start a scan.</p></div>
   <form onSubmit={submitScope}>
    <label className={styles.consent}><input type="checkbox" checked={authorized} onChange={event=>{setAuthorized(event.target.checked);setScopeResult(null);}} /> I own these assets or have written permission to assess them.</label>
    <label>Exact hostnames (one per line or comma-separated)<textarea value={assets} onChange={event=>{setAssets(event.target.value);setScopeResult(null);}} rows={3} placeholder={"example.com\napp.example.com"} required /></label>
    <label>Authorization note<textarea value={authorizationNote} onChange={event=>{setAuthorizationNote(event.target.value);setScopeResult(null);}} rows={2} maxLength={1000} placeholder="Describe your ownership or written authorization..." required /></label>
    <label>Authorization expires on<input type="date" value={expiresOn} min={new Date().toISOString().slice(0,10)} onChange={event=>{setExpiresOn(event.target.value);setScopeResult(null);}} required /></label>
    <button type="submit">Validate authorization scope ↗</button>
   </form>
   {scopeResult&&<div className={scopeResult.ok?styles.scopeSuccess:styles.scopeError} role="status" aria-live="polite" aria-atomic="true"><b>{scopeResult.ok?"SCOPE FORMAT ACCEPTED":"SCOPE NOT ACCEPTED"}</b><p>{scopeResult.ok?"The declared hostnames and expiry passed local validation. No network activity occurred and no security finding was produced.":scopeResult.errors?.join(" ")}</p></div>}
   <small className={styles.local}>Local validation only · Your attestation is not independent proof of ownership · No network activity</small>
  </section>
  <section className={styles.controls}><div className={styles.between}><div><small>SECURITY BASELINE</small><h2>Control checklist</h2></div><span className={styles.count}>{summary.reviewedCount} REVIEWED</span></div><div className={styles.filters}>{groups.map(g=><button key={g} className={filter===g?styles.filterOn:styles.filter} aria-pressed={filter===g} onClick={()=>{setFilter(g);const first=controls.find(x=>g==="All controls"||x.group===g);if(first)setSelected(first.id);}}>{g}</button>)}</div><div className={styles.layout}><div className={styles.list}>{visible.map(x=><button key={x.id} className={selected===x.id?styles.itemOn:styles.item} aria-pressed={selected===x.id} onClick={()=>setSelected(x.id)}><span className={done.includes(x.id)?styles.checked:styles.check}>{done.includes(x.id)?"✓":""}</span><span className={styles.itemText}><small>{x.group} · {x.priority} priority</small><b>{x.title}</b><em>{x.detail}</em>{reviews[x.id]?.status==="gap-found"?<span className={styles.gapFlag}>Gap identified</span>:reviews[x.id]?.status==="evidence-present"?<span className={styles.evidenceFlag}>Evidence located</span>:<span className={styles.pendingFlag}>Not reviewed</span>}</span><i>›</i></button>)}</div><aside className={styles.detail}><small>CONTROL DETAIL</small><label>{active.group.toUpperCase()}</label><h3>{active.title}</h3><p>{active.detail}</p><div className={styles.evidence}><b>What good evidence looks like</b><ul>{active.evidence.map(item=><li key={item}>{item}</li>)}</ul></div><div className={styles.evidenceReview}><b>Evidence review status</b><label htmlFor="shield-evidence-status">Your assessment</label><select id="shield-evidence-status" disabled={!assessmentId||savingEvidence||activeReview.classification==="independently_verified"} value={activeReview.status} onChange={event=>updateReview(event.target.value,activeReview.note)}><option value="not-reviewed">Not reviewed</option><option value="evidence-present">Evidence located</option><option value="gap-found">Gap identified</option></select><label htmlFor="shield-evidence-note">Evidence reference or gap notes</label><textarea id="shield-evidence-note" disabled={!assessmentId||savingEvidence||activeReview.classification==="independently_verified"} value={activeReview.note} maxLength={500} rows={3} placeholder="Add a short reference, owner, date or next action..." onChange={event=>updateReview(activeReview.status,event.target.value)} /><small>{!assessmentId?"Create an authorized assessment before editing evidence.":activeReview.classification==="independently_verified"?"Independently verified · locked from owner edits":activeReview.note.length+"/500 characters"}</small><button type="button" className={styles.evidenceSave} disabled={!assessmentId||!dirtyEvidenceIds.includes(active.id)||savingEvidence||activeReview.classification==="independently_verified"} onClick={saveEvidenceReview}>{!assessmentId?"Create assessment first":savingEvidence?"Saving…":dirtyEvidenceIds.includes(active.id)?"Save evidence review":"Evidence saved"}</button>{activeReview.status==="gap-found"&&<div className={styles.remediationFields}><label htmlFor="shield-remediation-owner">Remediation owner (optional)</label><input id="shield-remediation-owner" disabled={!assessmentId||savingEvidence||activeReview.classification==="independently_verified"} value={activeReview.remediationOwner||""} maxLength={80} placeholder="Person or team responsible" onChange={event=>updateReview(activeReview.status,activeReview.note,event.target.value,activeReview.dueDate||"")} /><label htmlFor="shield-remediation-date">Target date (optional)</label><input id="shield-remediation-date" disabled={!assessmentId||savingEvidence||activeReview.classification==="independently_verified"} type="date" min={new Date().toISOString().slice(0,10)} value={activeReview.dueDate||""} onChange={event=>updateReview(activeReview.status,activeReview.note,activeReview.remediationOwner||"",event.target.value)} /></div>}</div><small className={styles.local}>Self-attested evidence · independent verification is pending · unsaved edits remain local until explicitly saved. No scan or live security verification is performed.</small></aside></div></section>
  <section className={styles.response}><div><small>INCIDENT READINESS</small><h2>Know the first five moves.</h2><p>A calm response starts with a prepared sequence, not guesswork.</p></div><button onClick={()=>setShowPlan(!showPlan)}>{showPlan?"Close response plan":"View response plan"} ↗</button>{showPlan&&<ol><li><b>Contain safely.</b> Limit affected access without destroying evidence.</li><li><b>Preserve evidence.</b> Record timestamps, alerts and relevant logs securely.</li><li><b>Notify the right people.</b> Follow your internal and legal escalation process.</li><li><b>Recover deliberately.</b> Restore from a known-good backup after validating the cause.</li><li><b>Learn and improve.</b> Document impact, root cause and follow-up actions.</li></ol>}</section>
  <ShieldReviewerPanel assessmentId={assessmentId} />
  <footer className={styles.foot}><b>AAHANA SHIELD</b><span>Defensive guidance, transparent evidence, human-owned decisions.</span></footer>
 </main>;
}
