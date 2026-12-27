import test from "node:test";
import assert from "node:assert/strict";
import {evaluateWorkerSandboxPolicy,getSandboxPolicyDefaults} from "./sandbox-policy.mjs";
test("defaults are bounded and non-executable",()=>{const d=getSandboxPolicyDefaults();assert.equal(d.network,"disabled");assert.equal(d.secrets,"none");assert.equal(d.executionEnabled,false);});
test("accepts only fully isolated no-network no-secret sandbox requests",()=>{const d=getSandboxPolicyDefaults();const result=evaluateWorkerSandboxPolicy(d);assert.equal(result.allowed,true);assert.equal(result.executable,false);});
test("fails closed when isolation, network or secret boundaries are weakened",()=>{const d=getSandboxPolicyDefaults();const result=evaluateWorkerSandboxPolicy({...d,network:"enabled",secrets:"mounted",isolated:false});assert.equal(result.allowed,false);assert.ok(result.reasons.includes("network_must_be_disabled"));assert.ok(result.reasons.includes("secrets_must_be_unavailable"));assert.ok(result.reasons.includes("isolation_required"));});
test("enforces resource ceilings",()=>{const d=getSandboxPolicyDefaults();const result=evaluateWorkerSandboxPolicy({...d,memoryMb:4096,cpuMillis:600000,wallTimeMs:1200000,maxOutputBytes:20000000});assert.equal(result.allowed,false);assert.equal(result.reasons.length,4);});
test("rejects missing or invalid resource bounds",()=>{assert.equal(evaluateWorkerSandboxPolicy({}).allowed,false);});
