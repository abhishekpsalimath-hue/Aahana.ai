-- Applied to Supabase project hkzgkdtfzrexpiwvodwk.
-- Persistent, owner-scoped Flow and Shield records. No live external actions are enabled.
create table if not exists public.flow_workflows (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 workflow_key text not null,
 name text not null check (char_length(name) between 1 and 120),
 definition jsonb not null check (jsonb_typeof(definition)='object' and pg_column_size(definition)<=65536),
 status text not null default 'draft' check (status in ('draft','pending_approval','approved','rejected','archived')),
 revision integer not null default 1 check (revision > 0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(user_id, workflow_key)
);
create table if not exists public.flow_approval_events (
 id uuid primary key default gen_random_uuid(),
 workflow_id uuid not null references public.flow_workflows(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 decision text not null check (decision in ('submitted','approved','rejected','revoked')),
 note text not null default '' check (char_length(note)<=2000),
 definition_revision integer not null check (definition_revision>0),
 created_at timestamptz not null default now()
);
create table if not exists public.flow_execution_runs (
 id uuid primary key default gen_random_uuid(),
 workflow_id uuid not null references public.flow_workflows(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 workflow_revision integer not null check (workflow_revision>0),
 execution_mode text not null default 'dry_run' check (execution_mode in ('dry_run','live')),
 status text not null check (status in ('queued','running','succeeded','failed','cancelled','blocked')),
 input_snapshot jsonb not null default '{}'::jsonb check (jsonb_typeof(input_snapshot)='object' and pg_column_size(input_snapshot)<=65536),
 result_snapshot jsonb not null default '{}'::jsonb check (jsonb_typeof(result_snapshot)='object' and pg_column_size(result_snapshot)<=65536),
 error_summary text check (error_summary is null or char_length(error_summary)<=1000),
 started_at timestamptz,
 finished_at timestamptz,
 created_at timestamptz not null default now()
);
create table if not exists public.shield_assessments (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 title text not null check (char_length(title) between 1 and 160),
 scope jsonb not null default '{}'::jsonb check (jsonb_typeof(scope)='object' and pg_column_size(scope)<=32768),
 authorization_note text not null default '' check (char_length(authorization_note)<=2000),
 authorization_expires_at date,
 status text not null default 'in_progress' check (status in ('in_progress','completed','archived')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.shield_evidence_reviews (
 id uuid primary key default gen_random_uuid(),
 assessment_id uuid not null references public.shield_assessments(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 control_id text not null check (char_length(control_id) between 1 and 100),
 review_status text not null check (review_status in ('not_reviewed','evidence_present','gap_found')),
 evidence_reference text not null default '' check (char_length(evidence_reference)<=2000),
 evidence_classification text not null default 'self_attested' check (evidence_classification in ('self_attested','independently_verified','verification_pending')),
 verifier_id uuid references auth.users(id),
 verification_note text not null default '' check (char_length(verification_note)<=2000),
 remediation_owner text not null default '' check (char_length(remediation_owner)<=120),
 due_date date,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(assessment_id,control_id),
 check ((evidence_classification='independently_verified' and verifier_id is not null and verification_note<>'') or evidence_classification<>'independently_verified')
);
alter table public.flow_workflows enable row level security;
alter table public.flow_approval_events enable row level security;
alter table public.flow_execution_runs enable row level security;
alter table public.shield_assessments enable row level security;
alter table public.shield_evidence_reviews enable row level security;
create policy "Users manage their Flow workflows" on public.flow_workflows for all to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id);
create policy "Users read their Flow approval history" on public.flow_approval_events for select to authenticated using (auth.uid()=user_id);
create policy "Users record their Flow approval decisions" on public.flow_approval_events for insert to authenticated with check (auth.uid()=user_id and decision in ('submitted','approved','rejected','revoked'));
create policy "Users read their Flow execution history" on public.flow_execution_runs for select to authenticated using (auth.uid()=user_id);
create policy "Users create dry run records" on public.flow_execution_runs for insert to authenticated with check (auth.uid()=user_id and execution_mode='dry_run');
create policy "Users manage their Shield assessments" on public.shield_assessments for all to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id);
create policy "Users manage their Shield evidence reviews" on public.shield_evidence_reviews for all to authenticated using (auth.uid()=user_id and evidence_classification<>'independently_verified') with check (auth.uid()=user_id and evidence_classification<>'independently_verified');
create index if not exists flow_workflows_user_updated_idx on public.flow_workflows(user_id,updated_at desc);
create index if not exists flow_approval_events_user_created_idx on public.flow_approval_events(user_id,created_at desc);
create index if not exists flow_execution_runs_user_created_idx on public.flow_execution_runs(user_id,created_at desc);
create index if not exists shield_assessments_user_updated_idx on public.shield_assessments(user_id,updated_at desc);
create index if not exists shield_evidence_reviews_assessment_idx on public.shield_evidence_reviews(assessment_id,control_id);
