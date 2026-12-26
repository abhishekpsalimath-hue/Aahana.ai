import test from "node:test";
import assert from "node:assert/strict";
import {createQueueState,enqueueTask,claimTask,startTask,completeTask,failTask,cancelTask,recoverStaleLeases,getQueueSummary} from "./queue-contract.mjs";
const input=(overrides={})=>({id:"task-1",idempotencyKey:"idem-1",ownerId:"owner-1",repository:"org/repo",paths:["src/a.js"],conflictKeys:["src/a.js"],maxAttempts:2,...overrides});
const add=(state=createQueueState(),data=input(),now=100)=>enqueueTask(state,data,now);
test("queue contract records owner-scoped task request and rejects incomplete scope",()=>{
 const r=add();assert.equal(r.ok,true);assert.equal(r.state.tasks[0].status,"queued");
 assert.equal(add(createQueueState(),input({paths:[]}),100).reason,"explicit_paths_required");
 assert.equal(add(createQueueState(),input({ownerId:""}),100).reason,"owner_required");
});
test("stable task/idempotency keys prevent duplicate dispatch",()=>{
 const a=add(),b=enqueueTask(a.state,input({id:"task-2"}),101);
 assert.equal(b.duplicate,true);assert.equal(b.state.tasks.length,1);
});
test("lease claim is exclusive for overlapping conflict keys",()=>{
 const a=add();const b=enqueueTask(a.state,input({id:"task-2",idempotencyKey:"idem-2"}),100);
 const c=claimTask(b.state,{workerId:"worker-a",now:100,leaseMs:50});
 assert.equal(c.ok,true);assert.equal(c.task.lease.expiresAt,150);
 const d=claimTask(c.state,{workerId:"worker-b",now:100,leaseMs:50});
 assert.equal(d.ok,false);assert.equal(d.reason,"path_conflict");
});
test("task lifecycle requires a matching unexpired lease token",()=>{
 const a=add(),c=claimTask(a.state,{workerId:"worker-a",now:100,leaseMs:100});
 assert.equal(startTask(c.state,{taskId:"task-1",leaseToken:"wrong",now:101}).ok,false);
 const s=startTask(c.state,{taskId:"task-1",leaseToken:c.task.lease.token,now:101});
 const done=completeTask(s.state,{taskId:"task-1",leaseToken:c.task.lease.token,now:102,artifact:"commit-sha"});
 assert.equal(done.state.tasks[0].status,"completed");assert.equal(done.events.at(-1).type,"completed");
});
test("failures use bounded exponential backoff then dead-letter",()=>{
 const a=add(),c=claimTask(a.state,{workerId:"worker-a",now:100,leaseMs:100});
 const f=failTask(c.state,{taskId:"task-1",leaseToken:c.task.lease.token,error:"test failed",now:110,baseBackoffMs:10,maxBackoffMs:20});
 assert.equal(f.state.tasks[0].status,"queued");assert.equal(f.state.tasks[0].availableAt,120);
 const c2=claimTask(f.state,{workerId:"worker-b",now:120,leaseMs:100});
 const f2=failTask(c2.state,{taskId:"task-1",leaseToken:c2.task.lease.token,error:"again",now:121});
 assert.equal(f2.state.tasks[0].status,"dead_letter");
});
test("stale leases recover without allowing old lease token to complete",()=>{
 const a=add(),c=claimTask(a.state,{workerId:"worker-a",now:100,leaseMs:10});
 const recovered=recoverStaleLeases(c.state,{now:111,baseBackoffMs:1});
 assert.deepEqual(recovered.recoveredTaskIds,["task-1"]);
 assert.equal(recovered.state.tasks[0].status,"queued");
 assert.equal(completeTask(c.state,{taskId:"task-1",leaseToken:c.task.lease.token,now:112}).ok,false);
});
test("cancellation is owner-scoped and terminal",()=>{
 const a=add();assert.equal(cancelTask(a.state,{taskId:"task-1",ownerId:"other",now:101}).reason,"owner_mismatch");
 const c=cancelTask(a.state,{taskId:"task-1",ownerId:"owner-1",now:101});
 assert.equal(c.state.tasks[0].status,"cancelled");
 assert.equal(cancelTask(c.state,{taskId:"task-1",ownerId:"owner-1",now:102}).reason,"task_already_terminal");
});
test("queue summary explicitly refuses to claim durable or production execution",()=>{
 const s=getQueueSummary(add().state);
 assert.equal(s.durable,false);assert.equal(s.productionExecutionEnabled,false);assert.equal(s.counts.queued,1);
});
