"use client";
import { useEffect, useRef, useState } from "react";
import styles from "./flow.module.css";
import { createDryRunPlan, validateWorkflow, parseWorkflowExport } from "@/lib/flow/workflow-model.mjs";
import { suggestWorkflowTemplate } from "@/lib/flow/workflow-planner.mjs";
import { createWorkflowDraft } from "@/lib/flow/workflow-draft.mjs";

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
 const [templateQuery,setTemplateQuery]=useState("");
 const [savedWorkflowId,setSavedWorkflowId]=useState(null);
 const [savedWorkflows,setSavedWorkflows]=useState([]);
 const [savedWorkflowRevision,setSavedWorkflowRevision]=useState(null);
 const [savedWorkflowFingerprint,setSavedWorkflowFingerprint]=useState(null);
 const [persistenceMessage,setPersistenceMessage]=useState("Not saved to your account yet.");
 const [busy,setBusy]=useState(false);
 const [history,setHistory]=useState({approvals:[],runs:[]});
 const pendingRunKey=useRef(null);
 useEffect(()=>{ fetch("/api/flow/workflows").then(r=>r.ok?r.json():Promise.reject()).then(data=>{const list=data.workflows||[];setSavedWorkflows(list);const found=list[0];if(found){setSavedWorkflowId(found.id);setSavedWorkflowRevision(found.revision);setWorkflowMeta({id:found.workflow_key,name:found.name,source:"saved"});setWorkflowSteps(found.definition.steps||[]);setSavedWorkflowFingerprint(JSON.stringify({id:found.workflow_key,name:found.name,steps:found.definition.steps||[]}));setActiveId(found.workflow_key);setPersistenceMessage("Your latest saved workflow is ready to edit.");}}).catch(()=>setPersistenceMessage("Sign in to save and sync workflows.")); fetch("/api/flow/runs").then(response=>response.ok?response.json():null).then(data=>{if(data)setHistory(current=>({...current,runs:data.runs||[]}));}).catch(()=>{}); fetch("/api/flow/approvals").then(response=>response.ok?response.json():null).then(data=>{if(data)setHistory(current=>({...current,approvals:data.approvals||[]}));}).catch(()=>{}); },[]);
 async function saveWorkflow(){setBusy(true);try{const response=await fetch("/api/flow/workflows",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({workflowKey:workflowId,name:workflowName,definition:{id:workflowId,name:workflowName,steps:workflowSteps}})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Save failed");setSavedWorkflowId(data.workflow.id);setSavedWorkflowRevision(data.workflow.revision);setSavedWorkflowFingerprint(JSON.stringify({id:data.workflow.workflow_key,name:data.workflow.name,steps:data.workflow.definition.steps||[]}));setSavedWorkflows(current=>[data.workflow,...current.filter(item=>item.id!==data.workflow.id)]);pendingRunKey.current=null;setPersistenceMessage("Saved · revision "+data.workflow.revision);}catch(error){setPersistenceMessage(error.message||"Could not save workflow.");}finally{setBusy(false);}}
 async function submitApproval(decision="submitted"){if(!savedWorkflowId){setPersistenceMessage("Save the workflow before recording an approval decision.");return;}setBusy(true);try{const response=await fetch("/api/flow/approvals",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({workflowId:savedWorkflowId,decision,note:"Owner recorded: "+decision+" for this workflow revision."})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Approval decision failed");setHistory(current=>({...current,approvals:[data.approval,...current.approvals]}));setPersistenceMessage("Approval decision recorded: "+decision+". Live integrations remain disabled.");}catch(error){setPersistenceMessage(error.message||"Could not record approval decision.");}finally{setBusy(false);}}
 const [workflowMeta,setWorkflowMeta]=useState({id:"enquiries",name:"New enquiry follow-up",source:"template"});
 const [importMessage,setImportMessage]=useState("");
 const [workflowSteps,setWorkflowSteps]=useState(()=>toWorkflowSteps(templates[0]));
 const [newStepLabel,setNewStepLabel]=useState("");
 const [newOperation,setNewOperation]=useState("prepare_summary");
 const [nextStepId,setNextStepId]=useState(1);
 const [prompt,setPrompt]=useState("");
 const [draft,setDraft]=useState(null);
 const [dryRun,setDryRun]=useState(null);
 const [logs,setLogs]=useState(false);
 const workflowName=workflowMeta.name;
 const workflowId=workflowMeta.id;
 const workflowFingerprint=JSON.stringify({id:workflowId,name:workflowName,steps:workflowSteps});
 const savedWorkflowIsCurrent=Boolean(savedWorkflowId&&savedWorkflowFingerprint===workflowFingerprint);
 const completed=dryRun?.steps?.filter(step=>step.status==="simulated").length||0;
 const suggestion=suggestWorkflowTemplate(prompt);
 const visibleTemplates=templates.filter((template)=>[template.name,template.category,template.detail].join(" ").toLowerCase().includes(templateQuery.trim().toLowerCase()));
 async function persistDryRun(plan){setDryRun(plan);setLogs(true);if(!savedWorkflowIsCurrent){setPersistenceMessage("Save the exact current workflow revision before recording a server-validated dry run.");return;}const requestIdentity=pendingRunKey.current?.workflowId===savedWorkflowId?pendingRunKey.current:{workflowId:savedWorkflowId,key:crypto.randomUUID()};pendingRunKey.current=requestIdentity;setBusy(true);try{const response=await fetch("/api/flow/runs",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({workflowId:savedWorkflowId,expectedRevision:savedWorkflowRevision,idempotencyKey:requestIdentity.key})});const data=await response.json();if(!response.ok)throw new Error(data.error||"History save failed");pendingRunKey.current=null;setHistory(current=>current.runs.some(run=>run.id===data.run.id)?current:{...current,runs:[data.run,...current.runs]});setPersistenceMessage(data.replayed?"Existing dry-run result recovered safely.":"Server-validated dry-run result saved to execution history.");}catch(error){setPersistenceMessage(error.message||"Could not save run history. Retry will reuse the same request identity.");}finally{setBusy(false);}}
 function openSavedWorkflow(key){
  const found=savedWorkflows.find(item=>item.workflow_key===key);
  if(!found)return;
  setSavedWorkflowId(found.id);setSavedWorkflowRevision(found.revision);
  setWorkflowMeta({id:found.workflow_key,name:found.name,source:"saved"});
  setWorkflowSteps(found.definition.steps||[]);setActiveId(found.workflow_key);
  setSavedWorkflowFingerprint(JSON.stringify({id:found.workflow_key,name:found.name,steps:found.definition.steps||[]}));
  setDraft(null);setDryRun(null);setLogs(false);setPersistenceMessage("Loaded your saved workflow · revision "+found.revision+".");
 }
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
  <header className={styles.top}><a className={styles.brand} href="/"><b>a</b>Aahana <i>Flow</i></a><div><span>YOUR AUTOMATION WORKSPACE</span><a href="/">Back to Aahana</a></div></header>
  <section className={styles.hero}><div><small>● AAHANA FLOW</small><h1>Make work <em>flow.</em></h1><p>Turn repeatable work into clear steps. Start with a simple description or choose a ready-made workflow, then review everything before saving.</p></div><aside><b>You stay in control</b><span>Nothing is sent or changed by a preview.</span></aside></section>
  <section className={styles.prompt}>
   <small>STEP 1 · TELL FLOW WHAT YOU NEED</small><h2>What should Flow help you with?</h2>
   <form onSubmit={makeDraft}><label className={styles.sr} htmlFor="flow-prompt">Describe a workflow</label><input id="flow-prompt" value={prompt} onChange={e=>setPrompt(e.target.value)} maxLength={500} placeholder="For example: Every morning, prepare a sales summary for me to review…" /><button disabled={!prompt.trim()}>Create my workflow ↗</button></form>
   <p>Flow will suggest a starting plan from its built-in patterns. You can edit every step. This preview does not connect apps, schedule jobs or send messages.</p>
   {prompt.trim()&&<div className={styles.draft}><b>A STARTING POINT FOR YOU</b>{suggestion.matched?<><p>{templates.find(t=>t.id===suggestion.templateId)?.name} — {suggestion.reason}</p><small>Suggested match: {suggestion.confidence}. You can change any step before saving.</small><button type="button" onClick={()=>loadTemplate(suggestion.templateId)}>Load suggested starter ↗</button></>:<p>{suggestion.reason}</p>}</div>}
   {draft&&<div className={styles.draft} role="status" aria-live="polite" aria-atomic="true"><b>{draft.ok?"STRUCTURED WORKFLOW DRAFT":"NO WORKFLOW GENERATED"}</b><p>{draft.ok?draft.workflow.name+": "+draft.requestSummary:draft.reason}</p>{draft.ok?<><small>Validated · {draft.workflow.steps.length} steps · {draft.confidence} confidence · no external side effects</small><ol>{draft.explanations.map(step=><li key={step.stepId}><b>{step.sequence}. {step.label}</b><br />{step.explanation}</li>)}</ol></>:<small>Choose a starter manually or describe a clearer outcome. Nothing was guessed or executed.</small>}</div>}
  </section>
  <div className={styles.section}><div><small>OR STEP 1 · CHOOSE A STARTER</small><h2>Pick a workflow to begin</h2></div><span>{visibleTemplates.length} OF {templates.length} STARTERS</span></div>
  <div className={styles.templateSearch}><label htmlFor="flow-template-search">Find a starting point</label><input id="flow-template-search" value={templateQuery} onChange={event=>setTemplateQuery(event.target.value)} placeholder="Search sales, invoices, support, inventory…" /></div>
  <section className={styles.cards}>{visibleTemplates.map(t=><button key={t.id} className={workflowMeta.source==="template"&&activeId===t.id?styles.cardOn:styles.card} aria-pressed={workflowMeta.source==="template"&&activeId===t.id} onClick={()=>loadTemplate(t.id)}><small>{t.category}</small><b>{t.name}</b><p>{t.detail}</p><span>Use this starter →</span></button>)}{visibleTemplates.length===0&&<p className={styles.emptyTemplates}>No matching starter. Try a different word or describe your workflow above.</p>}</section>
  <section className={styles.builder}><header><div><small>STEP 2 · REVIEW AND SHAPE YOUR WORKFLOW</small><h2>{workflowName}</h2><p>{workflowMeta.source==="template"&&templates.find(t=>t.id===workflowId)?.detail||"Your workflow plan. Edit the steps to match the way you work."}</p><label className={styles.workflowNameEditor}><span>WORKFLOW NAME</span><input aria-label="Workflow name" value={workflowName} maxLength={120} onChange={event=>{setWorkflowMeta(current=>({...current,name:event.target.value,source:"custom"}));setDryRun(null);setLogs(false);setDraft(null);}} /></label>{savedWorkflows.length>0&&<label className={styles.savedWorkflowPicker}><span>MY SAVED WORKFLOWS</span><select aria-label="Open a saved workflow" value={savedWorkflowIsCurrent?workflowId:""} onChange={event=>openSavedWorkflow(event.target.value)}><option value="">Choose a saved workflow…</option>{savedWorkflows.map(item=><option key={item.id} value={item.workflow_key}>{item.name}</option>)}</select></label>}</div><div className={styles.builderActions}><button type="button" disabled={busy} onClick={saveWorkflow}>{busy?"Saving…":"Save workflow"}</button><button type="button" disabled={busy||!savedWorkflowIsCurrent} onClick={()=>submitApproval("submitted")}>Send for review</button><button type="button" disabled={busy||!savedWorkflowIsCurrent} onClick={()=>persistDryRun(createDryRunPlan({id:workflowId,name:workflowName,steps:workflowSteps}))}>{busy?"Saving…":"Preview workflow ▶"}</button></div></header>
   <div className={styles.canvas}><div className={styles.workflowGuide}><div><b>1</b><span><strong>Start</strong><small>What begins the work?</small></span></div><div><b>2</b><span><strong>Actions</strong><small>What should Flow prepare?</small></span></div><div><b>3</b><span><strong>Review</strong><small>Who gives the final approval?</small></span></div></div>{importMessage&&<p className={styles.importMessage} role="status" aria-live="polite">{importMessage}</p>}<div className={styles.canvasHeading}><div><small>YOUR WORKFLOW · {workflowSteps.length} STEPS</small><p role="status" aria-live="polite">{persistenceMessage}</p></div><span className={savedWorkflowIsCurrent?styles.savedState:styles.unsavedState}>{savedWorkflowIsCurrent?"✓ Saved":"● Changes not saved"}</span></div>
    <form className={styles.addStep} onSubmit={addAction}><input aria-label="New workflow action" value={newStepLabel} onChange={e=>setNewStepLabel(e.target.value)} maxLength={160} placeholder="What should happen next? e.g. Check the enquiry details" /><select aria-label="Action type" value={newOperation} onChange={e=>setNewOperation(e.target.value)}><option value="prepare_summary">Prepare a summary</option><option value="validate_fields">Check required details</option><option value="collect_sample_data">Gather approved information</option><option value="assign_owner">Assign a person</option><option value="prepare_draft">Prepare a message for review</option><option value="notify_owner">Notify the owner after approval</option></select><button disabled={!newStepLabel.trim()||workflowSteps.length>=30}>+ Add step</button></form>
    <div className={styles.nodes}>{workflowSteps.map((step,i)=><div className={styles.nodeWrap} key={step.id}><article className={dryRun?.steps?.[i]?.status==="simulated"?styles.nodeDone:styles.node}><span>{step.type==="trigger"?"◉":step.type==="approval"?"✓":"↗"}</span><div><small>{step.type==="trigger"?"STARTS WHEN":step.type==="approval"?"FINAL REVIEW":"STEP "+String(i-1).padStart(2,"0")}</small><b>{step.label}</b></div><i>{dryRun?.steps?.[i]?.status==="simulated"?"✓":dryRun?.steps?.[i]?.status==="awaiting-human-approval"?"!":"•••"}</i>{step.type==="action"&&<button className={styles.removeStep} type="button" aria-label={"Remove "+step.label} onClick={()=>removeAction(step.id)}>×</button>}</article>{step.type==="action"&&<div className={styles.actionEditor}><label><span>Action label</span><input aria-label={"Edit label for "+step.label} value={step.label} maxLength={160} onChange={e=>updateAction(step.id,{label:e.target.value})}/></label><label><span>Operation</span><select aria-label={"Change operation for "+step.label} value={step.operation} onChange={e=>updateAction(step.id,{operation:e.target.value})}><option value="assign_owner">Assign a person</option><option value="prepare_draft">Prepare a message for review</option><option value="validate_fields">Check required details</option><option value="collect_sample_data">Gather approved information</option><option value="prepare_summary">Prepare a summary</option><option value="notify_owner">Notify the owner after approval</option></select></label><div className={styles.reorderControls}><button type="button" disabled={i<=1} aria-label={"Move "+step.label+" up"} onClick={()=>moveAction(step.id,-1)}>↑ Move up</button><button type="button" disabled={i>=workflowSteps.length-2} aria-label={"Move "+step.label+" down"} onClick={()=>moveAction(step.id,1)}>↓ Move down</button></div></div>}{i<workflowSteps.length-1&&<div className={styles.connector}>↓</div>}</div>)}</div>
    <footer><span role="status" aria-live="polite" aria-atomic="true">● {dryRun?.ok?completed+" steps simulated · approval pending":dryRun?"Dry run blocked · fix workflow definition":"Ready to preview your workflow"}</span><button onClick={()=>setLogs(!logs)}>{logs?"Hide preview details":"See preview details"} ↗</button></footer>
    {logs&&<div className={styles.logs}><b>Workflow preview</b>{dryRun?.ok?<><p>{dryRun.steps.length-1} steps simulated. The final human approval remains pending; nothing was sent or changed.</p><ul>{dryRun.steps.map(step=><li key={step.stepId}>{step.sequence}. {step.label} — {step.status}</li>)}</ul></>:<><p>The workflow did not pass its safety checks.</p><ul>{(dryRun?.errors||["Run the validation again."]).map(error=><li key={error}>{error}</li>)}</ul></>}<small>Preview only · No emails sent, files changed or external actions performed.</small></div>}
   </div>
  </section>
  <details className={styles.advancedTools}><summary>Advanced tools · import or export a workflow</summary><div><label className={styles.importButton}>Import workflow file<input type="file" accept=".json,application/json" onChange={importWorkflow}/></label><button type="button" onClick={exportWorkflow}>Export workflow file ↓</button></div></details>
  <section className={styles.historyPanel} aria-label="Saved Flow execution history">
   <div><small>STEP 3 · ACTIVITY</small><h2>Approvals & workflow previews</h2><p>See what has been saved in your account. No external actions are performed by these previews.</p></div>
   <div className={styles.historyColumns}>
    <div><b>Review requests</b>{history.approvals.length?history.approvals.slice(0,8).map(item=><article key={item.id}><span>{item.decision.toUpperCase()}</span><small>Revision {item.definition_revision} · {new Date(item.created_at).toLocaleString()}</small><p>{item.note||"No note supplied."}</p></article>):<p>No approval decisions recorded yet.</p>}</div>
    <div><b>Workflow previews</b>{history.runs.length?history.runs.slice(0,8).map(item=><article key={item.id}><span>{item.status.toUpperCase()}</span><small>Revision {item.workflow_revision} · {new Date(item.created_at).toLocaleString()}</small><p>{item.execution_mode.replaceAll("_"," ")} · {item.error_summary||"No external actions were executed."}</p></article>):<p>No saved dry runs yet.</p>}</div>
   </div>
  </section>
  <footer className={styles.foot}><b>AAHANA FLOW</b><span>Build a clear process. Review it. Keep control of every important action.</span></footer>
 </main>;
}
