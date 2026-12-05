-- Enforce parent ownership for child records even when clients call Supabase directly.
-- API checks are retained, but database policy is the final authorization boundary.
-- Wrap auth.uid() in a scalar SELECT so Postgres evaluates it once per statement.

drop policy if exists "Users create dry run records" on public.flow_execution_runs;
drop policy if exists "Users create own workflow dry run records" on public.flow_execution_runs;
create policy "Users create own workflow dry run records"
on public.flow_execution_runs
for insert
to authenticated
with check (
  (select auth.uid()) = user_id
  and execution_mode = 'dry_run'
  and exists (
    select 1
    from public.flow_workflows w
    where w.id = workflow_id
      and w.user_id = (select auth.uid())
  )
);

drop policy if exists "Users manage their Shield evidence reviews" on public.shield_evidence_reviews;
drop policy if exists "Users manage evidence for own assessments" on public.shield_evidence_reviews;
create policy "Users manage evidence for own assessments"
on public.shield_evidence_reviews
for all
to authenticated
using (
  (select auth.uid()) = user_id
  and evidence_classification <> 'independently_verified'
  and exists (
    select 1
    from public.shield_assessments a
    where a.id = assessment_id
      and a.user_id = (select auth.uid())
  )
)
with check (
  (select auth.uid()) = user_id
  and evidence_classification <> 'independently_verified'
  and exists (
    select 1
    from public.shield_assessments a
    where a.id = assessment_id
      and a.user_id = (select auth.uid())
  )
);

-- Optimize the remaining owner policies in this same bounded workstream.
drop policy if exists "Users read their Flow approval history" on public.flow_approval_events;
create policy "Users read their Flow approval history"
on public.flow_approval_events
for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "Users read their Flow execution history" on public.flow_execution_runs;
create policy "Users read their Flow execution history"
on public.flow_execution_runs
for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "Users manage their Flow workflows" on public.flow_workflows;
create policy "Users manage their Flow workflows"
on public.flow_workflows
for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage their Shield assessments" on public.shield_assessments;
create policy "Users manage their Shield assessments"
on public.shield_assessments
for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
