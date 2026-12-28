/**
 * SAARTH workforce queue contract — deterministic reference state machine.
 *
 * This module is an in-memory contract/test harness, NOT durable storage,
 * a scheduler, a worker, or a production execution engine. A production
 * adapter must implement atomic transactions/leases and append-only events.
 */
const TERMINAL = new Set(["completed","dead_letter","cancelled"]);
const ACTIVE = new Set(["leased","running"]);
const copy = value => structuredClone(value);
const event = (type,task,at,details={}) => Object.freeze({type,taskId:task.id,at,details:Object.freeze({...details})});
function result(tasks,events,extra={}) { const frozenTasks=Object.freeze(tasks); const frozenEvents=Object.freeze(events); return Object.freeze({state:Object.freeze({tasks:frozenTasks,events:frozenEvents}),events:frozenEvents,...extra}); }
function backoffMs(attempt,baseMs,maxMs) { return Math.min(maxMs,baseMs * (2 ** Math.max(0,attempt-1))); }

export function createQueueState(){ return Object.freeze({tasks:Object.freeze([]),events:Object.freeze([])}); }

export function enqueueTask(state,input,now=Date.now()){
 const tasks=state.tasks.map(copy), events=state.events.map(copy);
 if(!input || typeof input.id!=="string" || !input.id.trim()) return result(state.tasks,state.events,{ok:false,reason:"task_id_required"});
 if(tasks.some(t=>t.id===input.id || (input.idempotencyKey && t.idempotencyKey===input.idempotencyKey)))
  return result(state.tasks,state.events,{ok:true,duplicate:true,taskId:tasks.find(t=>t.id===input.id || (input.idempotencyKey && t.idempotencyKey===input.idempotencyKey)).id});
 if(typeof input.ownerId!=="string" || !input.ownerId.trim()) return result(state.tasks,state.events,{ok:false,reason:"owner_required"});
 if(typeof input.repository!=="string" || !input.repository.trim()) return result(state.tasks,state.events,{ok:false,reason:"repository_required"});
 if(!Array.isArray(input.paths) || input.paths.length===0 || input.paths.some(p=>typeof p!=="string" || !p.trim()))
  return result(state.tasks,state.events,{ok:false,reason:"explicit_paths_required"});
 if(!Number.isInteger(input.maxAttempts) || input.maxAttempts<1 || input.maxAttempts>5)
  return result(state.tasks,state.events,{ok:false,reason:"max_attempts_must_be_1_to_5"});
 const task={id:input.id,idempotencyKey:input.idempotencyKey??input.id,ownerId:input.ownerId,repository:input.repository,
  paths:[...new Set(input.paths)].sort(),conflictKeys:[...new Set(input.conflictKeys??input.paths)].sort(),
  status:"queued",attempt:0,maxAttempts:input.maxAttempts,availableAt:now,lease:null,
  createdAt:now,updatedAt:now,result:null,lastError:null};
 tasks.push(task); events.push(event("requested",task,now,{paths:task.paths}));
 return result(tasks,events,{ok:true,taskId:task.id});
}

export function claimTask(state,{workerId,now=Date.now(),leaseMs=60000}={}){
 if(typeof workerId!=="string" || !workerId.trim() || !Number.isFinite(leaseMs) || leaseMs<=0)
  return result(state.tasks,state.events,{ok:false,reason:"valid_worker_and_lease_required"});
 const tasks=state.tasks.map(copy), events=state.events.map(copy);
 const candidate=tasks.filter(t=>t.status==="queued" && t.availableAt<=now)
  .sort((a,b)=>a.createdAt-b.createdAt || a.id.localeCompare(b.id))[0];
 if(!candidate) return result(tasks,events,{ok:false,reason:"no_eligible_task"});
 const conflicts=tasks.filter(t=>t.id!==candidate.id && ACTIVE.has(t.status) && t.conflictKeys.some(k=>candidate.conflictKeys.includes(k)));
 if(conflicts.length) return result(tasks,events,{ok:false,reason:"path_conflict",conflictingTaskIds:conflicts.map(t=>t.id)});
 candidate.attempt+=1; candidate.status="leased"; candidate.lease={workerId,token:`${candidate.id}:${candidate.attempt}:${now}`,expiresAt:now+leaseMs};
 candidate.updatedAt=now; events.push(event("leased",candidate,now,{workerId,attempt:candidate.attempt,expiresAt:candidate.lease.expiresAt}));
 return result(tasks,events,{ok:true,task:copy(candidate)});
}

export function startTask(state,{taskId,leaseToken,now=Date.now()}={}){
 const tasks=state.tasks.map(copy),events=state.events.map(copy),t=tasks.find(x=>x.id===taskId);
 if(!t || t.status!=="leased" || t.lease?.token!==leaseToken || t.lease.expiresAt<=now)
  return result(state.tasks,state.events,{ok:false,reason:"valid_active_lease_required"});
 t.status="running";t.updatedAt=now;events.push(event("started",t,now,{workerId:t.lease.workerId}));
 return result(tasks,events,{ok:true,task:copy(t)});
}

export function completeTask(state,{taskId,leaseToken,now=Date.now(),artifact=null}={}){
 const tasks=state.tasks.map(copy),events=state.events.map(copy),t=tasks.find(x=>x.id===taskId);
 if(!t || t.status!=="running" || t.lease?.token!==leaseToken || t.lease.expiresAt<=now)
  return result(state.tasks,state.events,{ok:false,reason:"valid_running_lease_required"});
 t.status="completed";t.result=artifact;t.lease=null;t.updatedAt=now;
 events.push(event("completed",t,now,{artifact}));
 return result(tasks,events,{ok:true,task:copy(t)});
}

export function failTask(state,{taskId,leaseToken,error,now=Date.now(),baseBackoffMs=1000,maxBackoffMs=60000}={}){
 const tasks=state.tasks.map(copy),events=state.events.map(copy),t=tasks.find(x=>x.id===taskId);
 if(!t || !ACTIVE.has(t.status) || t.lease?.token!==leaseToken)
  return result(state.tasks,state.events,{ok:false,reason:"valid_lease_required"});
 t.lastError=String(error??"unspecified_failure");t.lease=null;t.updatedAt=now;
 if(t.attempt>=t.maxAttempts){t.status="dead_letter";events.push(event("dead_letter",t,now,{error:t.lastError}));}
 else {t.status="queued";t.availableAt=now+backoffMs(t.attempt,baseBackoffMs,maxBackoffMs);events.push(event("retry_scheduled",t,now,{availableAt:t.availableAt,error:t.lastError}));}
 return result(tasks,events,{ok:true,task:copy(t)});
}

export function cancelTask(state,{taskId,ownerId,now=Date.now()}={}){
 const tasks=state.tasks.map(copy),events=state.events.map(copy),t=tasks.find(x=>x.id===taskId);
 if(!t) return result(state.tasks,state.events,{ok:false,reason:"task_not_found"});
 if(t.ownerId!==ownerId) return result(state.tasks,state.events,{ok:false,reason:"owner_mismatch"});
 if(TERMINAL.has(t.status)) return result(state.tasks,state.events,{ok:false,reason:"task_already_terminal"});
 t.status="cancelled";t.lease=null;t.updatedAt=now;events.push(event("cancelled",t,now));
 return result(tasks,events,{ok:true,task:copy(t)});
}

export function recoverStaleLeases(state,{now=Date.now(),baseBackoffMs=1000,maxBackoffMs=60000}={}){
 const tasks=state.tasks.map(copy),events=state.events.map(copy),recovered=[];
 for(const t of tasks){
  if(!ACTIVE.has(t.status) || !t.lease || t.lease.expiresAt>now) continue;
  const oldWorker=t.lease.workerId;t.lease=null;t.updatedAt=now;recovered.push(t.id);
  if(t.attempt>=t.maxAttempts){t.status="dead_letter";events.push(event("dead_letter",t,now,{reason:"stale_lease_retry_limit",workerId:oldWorker}));}
  else {t.status="queued";t.availableAt=now+backoffMs(t.attempt,baseBackoffMs,maxBackoffMs);events.push(event("lease_recovered",t,now,{workerId:oldWorker,availableAt:t.availableAt}));}
 }
 return result(tasks,events,{ok:true,recoveredTaskIds:recovered});
}

export function getQueueSummary(state){
 const counts={queued:0,leased:0,running:0,completed:0,dead_letter:0,cancelled:0};
 for(const t of state.tasks) counts[t.status]=(counts[t.status]??0)+1;
 return Object.freeze({taskCount:state.tasks.length,counts:Object.freeze(counts),eventCount:state.events.length,
  durable:false,productionExecutionEnabled:false});
}
