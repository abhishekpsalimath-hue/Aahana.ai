"use client";
import { useEffect, useRef, useState } from "react";
import styles from "./flow.module.css";
import { createDryRunPlan, validateWorkflow, parseWorkflowExport } from "@/lib/flow/workflow-model.mjs";
import { suggestWorkflowTemplate } from "@/lib/flow/workflow-planner.mjs";
import { createWorkflowDraft } from "@/lib/flow/workflow-draft.mjs";
import { filterWorkflowTemplates } from "@/lib/flow/workflow-template-search.mjs";

const templates = [
 {id:"enquiries",name:"New enquiry follow-up",category:"Sales",detail:"Capture an enquiry, assign an owner and prepare a response.",steps:["New enquiry received","Assign to sales owner","Prepare follow-up draft","Approval before sending"],operations:["assign_owner","prepare_draft"]},
 {id:"invoice",name:"Invoice review",category:"Finance ops",detail:"Extract invoice details and route exceptions for review.",steps:["Invoice added","Extract supplier and totals","Check required fields","Human review and approval"],operations:["validate_fields","collect_sample_data"]},
 {id:"daily",name:"Daily business summary",category:"Operations",detail:"Prepare a daily snapshot from connected business data.",steps:["Weekday schedule","Collect approved source data","Prepare summary","Send report after approval"],operations:["collect_sample_data","prepare_summary"]},
 {id:"inventory",name:"Inventory count & variance review",category:"Warehouse",detail:"Prepare a stock-count review, validate variances and route exceptions to an owner.",steps:["Stock count or variance reported","Collect count evidence","Validate stock and bin fields","Assign an audit owner","Human approval before adjustment"],operations:["collect_sample_data","validate_fields","assign_owner"]},
 {id:"onboarding",name:"New employee onboarding",category:"People operations",detail:"Validate onboarding details, assign responsibilities and prepare a welcome pack for review.",steps:["New employee record received","Validate required details","Assign onboarding owner","Prepare welcome instructions","Human review before sharing"],operations:["validate_fields","assign_owner","prepare_draft"]},
 {id:"support",name:"Customer support triage",category:"Customer experience",detail:"Validate a support request, route ownership and prepare a response for approval.",steps:["Customer request received","Validate request details","Assign support owner","Prepare response draft","Human approval before sending"],operations:["validate_fields","assign_owner","prepare_draft"]},
 {id:"content",name:"Content review & approval",category:"Marketing",detail:"Check a submitted post, prepare review notes and require approval before publishing.",steps:["Content submitted for review","Validate required content fields","Prepare review notes","Human approval before publishing"],operations:["validate_fields","prepare_draft"]},
 {id:"incident",name:"Incident response coordination",category:"Risk & security",detail:"Capture incident context, assign an owner and prepare an escalation summary for human review.",steps:["Incident or alert reported","Collect incident details","Assign response owner","Prepare escalation summary","Notify owner after approval"],operations:["collect_sample_data","assign_owner","prepare_summary","notify_owner"]}
];
const toWorkflowSteps = (template) => template.steps.map((label,index) =>
 index===0?{id:"trigger",type:"trigger",label}:
 index===template.steps.length-1?{id:"approval",type:"approval",label}:
 {id:"action-"+index,type:"action",operation:template.operations[index-1],label}
);

export default function FlowWorkspace(){
 const [activeId,setActiveId]=useState("enquiries");
 const [savedWorkflowId,setSavedWorkflowId]=useState(null);
 const [savedWorkflowRevision,setSavedWorkflowRevision]=useState(null);
 const [savedWorkflowFingerprint,setSavedWorkflowFingerprint]=useState(null);
 const [savedWorkflows,setSavedWorkflows]=useState([]);
 const [persistenceMessage,setPersistenceMessage]=useState("Not saved to your account yet.");
 const [busy,setBusy]=useState(false);
 const [history,setHistory]=useState({approvals:[],runs:[]});
 const pendingRunKey=useRef(null);
 useEffect(()=>{ fetch("/api/flow/workflows").then(r=>r.ok?r.json():Promise.reject()).then(data=>{const workflows=Array.isArray(data.workflows)?data.workflows:[];setSavedWorkflows(workflows);const found=workflows.find(x=>x.workflow_key==="enquiries")||workflows[0];if(found){const steps=Array.isArray(found.definition?.steps)?found.definition.steps:[];setSavedWorkflowId(found.id);setSavedWorkflowRevision(found.revision);setWorkflowMeta({id:found.workflow_key,name:found.name,source:"saved"});setWorkflowSteps(steps);setSavedWorkflowFingerprint(JSON.stringify({id:found.workflow_key,name:found.name,steps}));setPersistenceMessage("Saved workflow loaded from your account.");}}).catch(()=>setPersistenceMessage("Sign in to save and sync workflows.")); fetch("/api/flow/runs").then(response=>response.ok?response.json():null).then(data=>{if(data)setHistory(current=>({...current,runs:data.runs||[]}));}).catch(()=>{}); fetch("/api/flow/approvals").then(response=>response.ok?response.json():null).then(data=>{if(data)setHistory(current=>({...current,approvals:data.approvals||[]}));}).catch(()=>{}); },[]);
 function restoreSavedWorkflow(id){const saved=savedWorkflows.find(item=>item.id===id);if(!saved)return;const steps=Array.isArray(saved.definition?.steps)?saved.definition.steps:[];const candidate={id:saved.workflow_key,name:saved.name,steps};const validation=validateWorkflow(candidate);if(!validation.valid){setPersistenceMessage("Saved workflow could not be restored: "+validation.errors.join(" "));return;}setActiveId(saved.workflow_key);setSavedWorkflowId(saved.id);setSavedWorkflowRevision(saved.revision);setWorkflowMeta({id:saved.workflow_key,name:saved.name,source:"saved"});setWorkflowSteps(steps);setSavedWorkflowFingerprint(JSON.stringify(candidate));setDraft(null);setDryRun(null);setLogs(false);pendingRunKey.current=null;setPersistenceMessage("Saved workflow restored from your account.");}
 async function saveWorkflow(){setBusy(true);try{const response=await fetch("/api/flow/workflows",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({workflowKey:workflowId,name:workflowName,definition:{id:workflowId,name:workflowName,steps:workflowSteps}})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Save failed");setSavedWorkflowId(data.workflow.id);setSavedWorkflowRevision(data.workflow.revision);setSavedWorkflowFingerprint(JSON.stringify({id:data.workflow.workflow_key,name:data.workflow.name,steps:data.workflow.definition.steps||[]}));setSavedWorkflows(current=>[data.workflow,...current.filter(item=>item.id!==data.workflow.id)]);pendingRunKey.current=null;setPersistenceMessage("Saved · revision "+data.workflow.revision);}catch(error){setPersistenceMessage(error.message||"Could not save workflow.");}finally{setBusy(false);}}
 async function submitApproval(){if(!savedWorkflowId){setPersistenceMessage("Save the workflow before requesting approval.");return;}setBusy(true);try{const response=await fetch("/api/flow/approvals",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({workflowId:savedWorkflowId,decision:"submitted",note:"Review requested for this workflow revision."})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Approval request failed");setHistory(current=>({...current,approvals:[data.approval,...current.approvals]}));setPersistenceMessage("Review request submitted. Live integrations remain disabled.");}catch(error){setPersistenceMessage(error.message||"Could not submit the review request.");}finally{setBusy(false);}}
 const [workflowMeta,setWorkflowMeta]=useState({id:"enquiries",name:"New enquiry follow-up",source:"template"});
 const [importMessage,setImportMessage]=useState("");
 const [workflowSteps,setWorkflowSteps]=useState(()=>toWorkflowSteps(templates[0]));
 const [newStepLabel,setNewStepLabel]=useState("");
 const [newOperation,setNewOperation]=useState("prepare_summary");
 const [nextStepId,setNextStepId]=useState(1);
 const [prompt,setPrompt]=useState("");
 const [templateQuery,setTemplateQuery]=useState("");
 const [draft,setDraft]=useState(null);
 const [dryRun,setDryRun]=useState(null);
 const [logs,setLogs]=useState(false);
 const workflowName=workflowMeta.name;
 const workflowId=workflowMeta.id;
 const workflowFingerprint=JSON.stringify({id:workflowId,name:workflowName,steps:workflowSteps});
 const savedWorkflowIsCurrent=Boolean(savedWorkflowId&&savedWorkflowFingerprint===workflowFingerprint);
 const completed=dryRun?.steps?.filter(step=>step.status==="simulated").length||0;
 const suggestion=suggestWorkflowTemplate(prompt);
 const visibleTemplates=filterWorkflowTemplates(templates,templateQuery);
 async function persistDryRun(plan){setDryRun(plan);setLogs(true);if(!savedWorkflowIsCurrent){setPersistenceMessage("Save the exact current workflow revision before recording a server-validated dry run.");return;}const requestIdentity=pendingRunKey.current?.workflowId===savedWorkflowId?pendingRunKey.current:{workflowId:savedWorkflowId,key:crypto.randomUUID()};pendingRunKey.current=requestIdentity;setBusy(true);try{const response=await fetch("/api/flow/runs",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({workflowId:savedWorkflowId,expectedRevision:savedWorkflowRevision,idempotencyKey:requestIdentity.key})});const data=await response.json();if(!response.ok)throw new Error(data.error||"History save failed");pendingRunKey.current=null;setHistory(current=>current.runs.some(run=>run.id===data.run.id)?current:{...current,runs:[data.run,...current.runs]});setPersistenceMessage(data.replayed?"Existing dry-run result recovered safely.":"Server-validated dry-run result saved to execution history.");}catch(error){setPersistenceMessage(error.message||"Could not save run history. Retry will reuse the same request identity.");}finally{setBusy(false);}}
 function makeDraft(e){
  e.preventDefault();
  const result=createWorkflowDraft(prompt);
  setDraft(result);
  setDryRun(null);
  setLogs(false);
  if(result.ok){
   setActiveId(result.workflow.id);
   setWorkflowMeta({id:result.workflow.id,name:result.workflow.name,source:"draft"});
   setWorkflowSteps(result.workflow.steps);
  }
 }
 function loadTemplate(id){
  const chosen=templates.find(t=>t.id===id);
  if(!chosen)return;
  setActiveId(chosen.id);
  setWorkflowMeta({id:chosen.id,name:chosen.name,source:"template"});
  setWorkflowSteps(toWorkflowSteps(chosen));
  setDraft(null);
  setDryRun(null);
  setLogs(false);
 }
 function addAction(e){
  e.preventDefault();
  const label=newStepLabel.trim();
  if(!label||workflowSteps.length>=30)return;
  const action={id:"custom-"+nextStepId,type:"action",operation:newOperation,label};
  setWorkflowSteps(current=>[...current.slice(0,-1),action,current[current.length-1]]);
  setNextStepId(value=>value+1);
  setNewStepLabel("");
  setDraft(null);
  setDryRun(null);
  setLogs(false);
 }
 function removeAction(id){
  setWorkflowSteps(current=>current.filter(step=>step.id!==id));
  setDraft(null);
  setDryRun(null);
  setLogs(false);
 }
 function updateAction(id, patch){
  setWorkflowSteps(current=>current.map(step=>step.id===id&&step.type==="action"?{...step,...patch}:step));
  setDryRun(null);
  setLogs(false);
  setDraft(null);
 }
 function moveAction(id, offset){
  setWorkflowSteps(current=>{
   const index=current.findIndex(step=>step.id===id&&step.type==="action");
   const target=index+offset;
   if(index<=0||target<=0||target>=current.length-1||current[target]?.type!=="action")return current;
   const next=[...current];
   [next[index],next[target]]=[next[target],next[index]];
   return next;
  });
  setDryRun(null);
  setLogs(false);
  setDraft(null);
 }
 function importWorkflow(event){
  const file=event.target.files?.[0];
  event.target.value="";
  setImportMessage("");
  if(!file)return;
  if(file.size>65536){setImportMessage("Import blocked: workflow file must be 64 KB or smaller.");return;}
  file.text().then(raw=>{
   let payload;
   try{payload=JSON.parse(raw);}catch{setImportMessage("Import blocked: file is not valid JSON.");return;}
   const parsed=parseWorkflowExport(payload);
   if(!parsed.valid){setImportMessage("Import blocked: "+parsed.errors.join(" "));return;}
   setActiveId(parsed.workflow.id);
   setWorkflowMeta({id:parsed.workflow.id,name:parsed.workflow.name,source:"import"});
   setWorkflowSteps(parsed.workflow.steps.map(step=>({...step})));
   setDraft(null);setDryRun(null);setLogs(false);
   setImportMessage("Imported and validated locally. No integrations were run.");
  }).catch(()=>setImportMessage("Import blocked: the selected file could not be read."));
 }
 function exportWorkflow(){
  const workflow={id:workflowId,name:workflowName,steps:workflowSteps};
  const validation=validateWorkflow(workflow);
  if(!validation.valid){
   setDryRun({ok:false,errors:validation.errors,steps:[],externalSideEffects:false});
   setLogs(true);
   return;
  }
  const payload={format:"aahana-flow-workflow",version:1,exportedAt:new Date().toISOString(),workflow};
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob);
  const link=document.createElement("a");
  link.href=url;
  link.download="aahana-flow-"+workflowId+".json";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <main className={styles.page}>
  <header className={styles.top}><a className={styles.brand} href="/"><b>a</b>Aahana <i>Flow</i></a><div><span>AUTHENTICATED WORKSPACE · DRY RUN ONLY</span><a href="/">Back to Aahana</a></div></header>
  <section className={styles.hero}><div><small>● BUSINESS AUTOMATION</small><h1>Make work <em>flow.</em></h1><p>Describe the outcome. Shape the workflow. Keep people in control of every important action.</p></div><aside><b>Human-led automation</b><span>Approvals built into the flow</span></aside></section>
  <section className={styles.prompt}>
   <small>START WITH AN OUTCOME</small><h2>What would you like to automate?</h2>
   <form onSubmit={makeDraft}><label className={styles.sr} htmlFor="flow-prompt">Describe a workflow</label><input id="flow-prompt" value={prompt} onChange={e=>setPrompt(e.target.value)} maxLength={500} placeholder="Every morning, prepare a sales summary and ask me to approve it..." /><button disabled={!prompt.trim()}>Create structured draft ↗</button></form>
   <p>This prototype uses transparent keyword matching and fixed safe starters—not an AI model. It creates a local draft only; it does not connect to apps, schedule jobs or send messages.</p>
   {prompt.trim()&&<div className={styles.draft}><b>STARTER SUGGESTION · KEYWORD MATCH ONLY</b>{suggestion.matched?<><p>{templates.find(t=>t.id===suggestion.templateId)?.name} — {suggestion.reason}</p><small>Confidence: {suggestion.confidence}. Review the complete steps before using a future integration.</small><button type="button" onClick={()=>loadTemplate(suggestion.templateId)}>Load suggested starter ↗</button></>:<p>{suggestion.reason}</p>}</div>}
   {draft&&<div className={styles.draft} role="status" aria-live="polite" aria-atomic="true"><b>{draft.ok?"STRUCTURED WORKFLOW DRAFT":"NO WORKFLOW GENERATED"}</b><p>{draft.ok?draft.workflow.name+": "+draft.requestSummary:draft.reason}</p>{draft.ok?<><small>Validated · {draft.workflow.steps.length} steps · {draft.confidence} confidence · no external side effects</small><ol>{draft.explanations.map(step=><li key={step.stepId}><b>{step.sequence}. {step.label}</b><br />{step.explanation}</li>)}</ol></>:<small>Choose a starter manually or describe a clearer outcome. Nothing was guessed or executed.</small>}</div>}
  </section>
  <div className={styles.section}><div><small>WORKFLOW STARTERS</small><h2>Start with a proven pattern</h2></div><span>{String(templates.length).padStart(2,"0")} TEMPLATES</span></div>
  <section className={styles.starterBrowser} aria-label="Workflow starters"><label className={styles.templateSearch}><span className={styles.sr}>Search workflow starters</span><input type="search" aria-label="Search workflow starters" value={templateQuery} onChange={event=>setTemplateQuery(event.target.value)} maxLength={120} placeholder="Search by workflow, category or task…" /></label>{visibleTemplates.length?<div className={styles.cards}>{visibleTemplates.map(t=><button key={t.id} className={workflowMeta.source==="template"&&activeId===t.id?styles.cardOn:styles.card} aria-pressed={workflowMeta.source==="template"&&activeId===t.id} onClick={()=>loadTemplate(t.id)}><small>{t.category}</small><b>{t.name}</b><p>{t.detail}</p><span>Open workflow →</span></button>)}</div>:<p className={styles.emptyTemplates} role="status">No workflow starters match “{templateQuery.trim()}”. Try a different word or category.</p>}</section>
  <section className={styles.builder}><header><div><small>VISUAL WORKFLOW</small><h2>{workflowName}</h2><p>{workflowMeta.source==="template"&&templates.find(t=>t.id===workflowId)?.detail||"Imported or custom workflow · review every step before use."}</p><label className={styles.workflowNameEditor}><span>WORKFLOW NAME</span><input aria-label="Workflow name" value={workflowName} maxLength={120} onChange={event=>{setWorkflowMeta(current=>({...current,name:event.target.value,source:"custom"}));setDryRun(null);setLogs(false);setDraft(null);}} /></label></div><div className={styles.builderActions}><label className={styles.importButton}>Import JSON<input type="file" accept=".json,application/json" onChange={importWorkflow}/></label><select aria-label="Restore saved workflow" value={savedWorkflowIsCurrent?savedWorkflowId||"":""} onChange={event=>restoreSavedWorkflow(event.target.value)} disabled={!savedWorkflows.length||busy}><option value="">Restore saved workflow…</option>{savedWorkflows.map(item=><option key={item.id} value={item.id}>{item.name} · v{item.revision}</option>)}</select><button type="button" onClick={exportWorkflow}>Export workflow ↓</button><button type="button" disabled={busy} onClick={saveWorkflow}>{busy?"Saving…":"Save workflow"}</button><button type="button" disabled={busy||!savedWorkflowIsCurrent} onClick={()=>submitApproval()}>Request approval</button><button type="button" disabled={busy||!savedWorkflowIsCurrent} onClick={()=>persistDryRun(createDryRunPlan({id:workflowId,name:workflowName,steps:workflowSteps}))}>{busy?"Saving…":"Run dry run ▶"}</button></div></header>
   <div className={styles.canvas}>{importMessage&&<p className={styles.importMessage} role="status" aria-live="polite">{importMessage}</p>}<small>FLOW CANVAS · {workflowSteps.length} STEPS</small><p role="status" aria-live="polite">{persistenceMessage}</p>
    <form className={styles.addStep} onSubmit={addAction}><input aria-label="New workflow action" value={newStepLabel} onChange={e=>setNewStepLabel(e.target.value)} maxLength={160} placeholder="Add an action to this workflow..." /><select aria-label="Action type" value={newOperation} onChange={e=>setNewOperation(e.target.value)}><option value="prepare_summary">Prepare summary</option><option value="validate_fields">Validate fields</option><option value="collect_sample_data">Collect sample data</option><option value="assign_owner">Assign owner</option><option value="prepare_draft">Prepare draft (approval required)</option><option value="notify_owner">Notify owner (approval required)</option></select><button disabled={!newStepLabel.trim()||workflowSteps.length>=30}>+ Add step</button></form>
    <div className={styles.nodes}>{workflowSteps.map((step,i)=><div className={styles.nodeWrap} key={step.id}><article className={dryRun?.steps?.[i]?.status==="simulated"?styles.nodeDone:styles.node}><span>{step.type==="trigger"?"◉":step.type==="approval"?"✓":"↗"}</span><div><small>STEP {String(i+1).padStart(2,"0")} · {step.type.toUpperCase()}</small><b>{step.label}</b></div><i>{dryRun?.steps?.[i]?.status==="simulated"?"✓":dryRun?.steps?.[i]?.status==="awaiting-human-approval"?"!":"•••"}</i>{step.type==="action"&&<button className={styles.removeStep} type="button" aria-label={"Remove "+step.label} onClick={()=>removeAction(step.id)}>×</button>}</article>{step.type==="action"&&<div className={styles.actionEditor}><label><span>Action label</span><input aria-label={"Edit label for "+step.label} value={step.label} maxLength={160} onChange={e=>updateAction(step.id,{label:e.target.value})}/></label><label><span>Operation</span><select aria-label={"Change operation for "+step.label} value={step.operation} onChange={e=>updateAction(step.id,{operation:e.target.value})}><option value="assign_owner">Assign owner</option><option value="prepare_draft">Prepare draft · approval required</option><option value="validate_fields">Validate fields</option><option value="collect_sample_data">Collect sample data</option><option value="prepare_summary">Prepare summary</option><option value="notify_owner">Notify owner · approval required</option></select></label><div className={styles.reorderControls}><button type="button" disabled={i<=1} aria-label={"Move "+step.label+" up"} onClick={()=>moveAction(step.id,-1)}>↑ Move up</button><button type="button" disabled={i>=workflowSteps.length-2} aria-label={"Move "+step.label+" down"} onClick={()=>moveAction(step.id,1)}>↓ Move down</button></div></div>}{i<workflowSteps.length-1&&<div className={styles.connector}>↓</div>}</div>)}</div>
    <footer><span role="status" aria-live="polite" aria-atomic="true">● {dryRun?.ok?completed+" steps simulated · approval pending":dryRun?"Dry run blocked · fix workflow definition":"Ready for a safe dry run"}</span><button onClick={()=>setLogs(!logs)}>{logs?"Hide run details":"View run details"} ↗</button></footer>
    {logs&&<div className={styles.logs}><b>Dry-run result</b>{dryRun?.ok?<><p>{dryRun.steps.length-1} steps simulated. The final human approval remains pending; nothing was sent or changed.</p><ul>{dryRun.steps.map(step=><li key={step.stepId}>{step.sequence}. {step.label} — {step.status}</li>)}</ul></>:<><p>The workflow did not pass its safety checks.</p><ul>{(dryRun?.errors||["Run the validation again."]).map(error=><li key={error}>{error}</li>)}</ul></>}<small>Validated locally · External side effects: none · Approval and run events are account-scoped records.</small></div>}
   </div>
  </section>
  <section className={styles.historyPanel} aria-label="Saved Flow execution history">
   <div><small>ACCOUNT HISTORY</small><h2>Approvals & dry runs</h2><p>Previously saved activity is restored from your authenticated account.</p></div>
   <div className={styles.historyColumns}>
    <div><b>Approval decisions</b>{history.approvals.length?history.approvals.slice(0,8).map(item=><article key={item.id}><span>{item.decision.toUpperCase()}</span><small>Revision {item.definition_revision} · {new Date(item.created_at).toLocaleString()}</small><p>{item.note||"No note supplied."}</p></article>):<p>No approval decisions recorded yet.</p>}</div>
    <div><b>Dry-run executions</b>{history.runs.length?history.runs.slice(0,8).map(item=><article key={item.id}><span>{item.status.toUpperCase()}</span><small>Revision {item.workflow_revision} · {new Date(item.created_at).toLocaleString()}</small><p>{item.execution_mode.replaceAll("_"," ")} · {item.error_summary||"No external actions were executed."}</p></article>):<p>No saved dry runs yet.</p>}</div>
   </div>
  </section>
  <footer className={styles.foot}><b>AAHANA FLOW</b><span>Think less about repetitive work. Keep control of what matters.</span></footer>
 </main>;
}
