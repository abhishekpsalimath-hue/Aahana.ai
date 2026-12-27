import { createHash } from "node:crypto";

const EVENT_TYPES = new Set(["task_requested","task_leased","task_started","task_completed","task_failed","task_cancelled","identity_registered","identity_suspended","identity_revoked","approval_granted","approval_denied","policy_blocked"]);
const FORBIDDEN_KEYS = /(?:secret|token|password|authorization|api.?key|credential|cookie|private.?key)/i;
const freeze = value => Object.freeze(value);
const stable = value => {
  if (Array.isArray(value)) return "[" + value.map(stable).join(",") + "]";
  if (value && typeof value === "object") return "{" + Object.keys(value).sort().map(k => JSON.stringify(k)+":"+stable(value[k])).join(",") + "}";
  return JSON.stringify(value);
};
const digest = value => createHash("sha256").update(stable(value)).digest("hex");
function safePayload(value, depth=0) {
  if (depth>5) return false;
  if (value === null || ["string","number","boolean"].includes(typeof value)) return typeof value !== "number" || Number.isFinite(value);
  if (Array.isArray(value)) return value.length<=50 && value.every(v=>safePayload(v,depth+1));
  if (!value || typeof value !== "object") return false;
  return Object.entries(value).every(([key,v])=>!FORBIDDEN_KEYS.test(key) && safePayload(v,depth+1));
}

/** Builds a hash-linked event candidate. This does not persist or authenticate it. */
export function createAuditEvent(input={}, previousHash="GENESIS") {
  if (!input || !EVENT_TYPES.has(input.type)) return freeze({ok:false,reason:"unsupported_event_type"});
  for (const key of ["eventId","ownerId","actorId","occurredAt"]) {
    if (typeof input[key] !== "string" || !input[key].trim()) return freeze({ok:false,reason:key+"_required"});
  }
  if (!Number.isFinite(Date.parse(input.occurredAt))) return freeze({ok:false,reason:"invalid_timestamp"});
  if (typeof previousHash !== "string" || !/^(GENESIS|[a-f0-9]{64})$/.test(previousHash)) return freeze({ok:false,reason:"invalid_previous_hash"});
  const payload=input.payload ?? {};
  if (!safePayload(payload)) return freeze({ok:false,reason:"unsafe_or_oversized_payload"});
  const body={eventId:input.eventId,type:input.type,ownerId:input.ownerId,actorId:input.actorId,taskId:input.taskId??null,occurredAt:input.occurredAt,payload,previousHash};
  return freeze({ok:true,event:freeze({...body,hash:digest(body)})});
}

/** Verifies ordering, uniqueness and hash links; storage immutability is external. */
export function verifyAuditChain(events=[]) {
  if (!Array.isArray(events)) return freeze({valid:false,reason:"events_must_be_array",verified:0});
  let previousHash="GENESIS";
  const ids=new Set();
  for (let i=0;i<events.length;i++) {
    const current=events[i];
    if (!current || ids.has(current.eventId)) return freeze({valid:false,reason:"duplicate_or_missing_event_id",verified:i});
    if (current.previousHash!==previousHash) return freeze({valid:false,reason:"previous_hash_mismatch",verified:i});
    const {hash,...body}=current;
    if (digest(body)!==hash) return freeze({valid:false,reason:"event_hash_mismatch",verified:i});
    ids.add(current.eventId); previousHash=hash;
  }
  return freeze({valid:true,verified:events.length,headHash:previousHash});
}
