#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL is required}"
owner="cccccccc-cccc-4ccc-8ccc-cccccccccccc"
claim_time="2099-12-04T08:00:00Z"

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
do $$
declare
  v_owner uuid := 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  v_record jsonb;
begin
  v_record := jsonb_build_object('revision',1,'task',jsonb_build_object(
    'taskId','ci-concurrent-high','ownerId',v_owner::text,'idempotencyKey','ci-concurrent-high-key',
    'title','Concurrent high priority','state','queued','workstream','flow',
    'actionScope','read-only','priority',100,'maxAttempts',3,'attempt',0
  ));
  perform public.aahana_enqueue_agent_task_v2(v_owner,'ci-concurrent-high-key',v_record,'{}'::jsonb);
  v_record := jsonb_build_object('revision',1,'task',jsonb_build_object(
    'taskId','ci-concurrent-low','ownerId',v_owner::text,'idempotencyKey','ci-concurrent-low-key',
    'title','Concurrent lower priority','state','queued','workstream','flow',
    'actionScope','read-only','priority',99,'maxAttempts',3,'attempt',0
  ));
  perform public.aahana_enqueue_agent_task_v2(v_owner,'ci-concurrent-low-key',v_record,'{}'::jsonb);
end $$;
SQL

lock_output="$(mktemp)"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -At >"$lock_output" <<SQL &
begin;
select id from public.aahana_agent_tasks
where owner_user_id = '$owner' and orchestration_task_id = 'ci-concurrent-high'
for update;
select pg_sleep(4);
commit;
SQL
locker_pid=$!
cleanup() {
  kill "$locker_pid" 2>/dev/null || true
  wait "$locker_pid" 2>/dev/null || true
  rm -f "$lock_output"
}
trap cleanup EXIT

for _ in $(seq 1 50); do
  if [[ -s "$lock_output" ]]; then break; fi
  sleep 0.1
done
if [[ ! -s "$lock_output" ]]; then
  echo "Timed out waiting for the competing transaction to lock the high-priority task."
  exit 1
fi

claimed_while_locked="$(psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -Atc "
select public.aahana_claim_agent_task_v2(
  '$owner'::uuid,
  'ci-worker-concurrent-b',
  'flow',
  '$claim_time'::timestamptz,
  ('$claim_time'::timestamptz + interval '30 seconds'),
  '{}'::jsonb
) #>> '{task,taskId}';
")"
if [[ "$claimed_while_locked" != "ci-concurrent-low" ]]; then
  echo "SKIP LOCKED failed: expected ci-concurrent-low, got '$claimed_while_locked'."
  exit 1
fi

wait "$locker_pid"
claimed_after_release="$(psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -Atc "
select public.aahana_claim_agent_task_v2(
  '$owner'::uuid,
  'ci-worker-concurrent-c',
  'flow',
  '$claim_time'::timestamptz,
  ('$claim_time'::timestamptz + interval '30 seconds'),
  '{}'::jsonb
) #>> '{task,taskId}';
")"
if [[ "$claimed_after_release" != "ci-concurrent-high" ]]; then
  echo "The locked task was not claimable after release: '$claimed_after_release'."
  exit 1
fi

echo "Concurrent claim test passed: a competing transaction was skipped and the locked task was claimed after release."
