-- Cover frequently joined foreign keys identified by the Supabase performance advisor.
create index if not exists flow_approval_events_workflow_id_idx
  on public.flow_approval_events(workflow_id);
create index if not exists flow_execution_runs_workflow_id_idx
  on public.flow_execution_runs(workflow_id);
create index if not exists shield_evidence_reviews_user_id_idx
  on public.shield_evidence_reviews(user_id);
create index if not exists shield_evidence_reviews_verifier_id_idx
  on public.shield_evidence_reviews(verifier_id);
create index if not exists shield_reviewer_authorizations_owner_idx
  on public.shield_reviewer_authorizations(owner_id, assessment_id);
