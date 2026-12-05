-- Enforce parent ownership for child records even when clients call Supabase directly.
-- API checks are retained, but database policy is the final authorization boundary.

drop policy if exists "Users create dry run records" on public.flow_execution_runs;
create policy "Users create own workflow dry run records"
on public.flow_execution_runs
for insert
to authenticated
with check (
  auth.uid() = user_id
  and execution_mode = 'dry_run'
  and exists (
    select 1
    from public.flow_workflows w
    where w.id = workflow_id
      and w.user_id = auth.uid()
  )
);

drop policy if exists "Users manage their Shield evidence reviews" on public.shield_evidence_reviews;
create policy "Users manage evidence for own assessments"
on public.shield_evidence_reviews
for all
to authenticated
using (
  auth.uid() = user_id
  and evidence_classification <> 'independently_verified'
  and exists (
    select 1
    from public.shield_assessments a
    where a.id = assessment_id
      and a.user_id = auth.uid()
  )
)
with check (
  auth.uid() = user_id
  and evidence_classification <> 'independently_verified'
  and exists (
    select 1
    from public.shield_assessments a
    where a.id = assessment_id
      and a.user_id = auth.uid()
  )
);
