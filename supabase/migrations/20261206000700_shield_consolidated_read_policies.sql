-- Consolidate Shield SELECT policies. Owners must retain visibility of
-- independently verified evidence; reviewers remain read-only and scoped.
drop policy if exists "Users manage their Shield assessments" on public.shield_assessments;
drop policy if exists "Authorized reviewers read Shield assessments" on public.shield_assessments;

create policy "Owners and authorized reviewers read Shield assessments"
  on public.shield_assessments for select to authenticated
  using (
    (select auth.uid()) = user_id
    or exists (
      select 1 from public.shield_reviewer_authorizations g
      where g.assessment_id = shield_assessments.id
        and g.owner_id = shield_assessments.user_id
        and g.reviewer_id = (select auth.uid())
        and g.revoked_at is null
        and shield_assessments.status <> 'archived'
        and (shield_assessments.authorization_expires_at is null
          or shield_assessments.authorization_expires_at >= current_date)
    )
  );

create policy "Owners create Shield assessments"
  on public.shield_assessments for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Owners update Shield assessments"
  on public.shield_assessments for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Owners delete Shield assessments"
  on public.shield_assessments for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users manage evidence for own assessments" on public.shield_evidence_reviews;
drop policy if exists "Authorized reviewers read Shield evidence" on public.shield_evidence_reviews;

create policy "Owners and authorized reviewers read Shield evidence"
  on public.shield_evidence_reviews for select to authenticated
  using (
    (
      (select auth.uid()) = user_id
      and exists (
        select 1 from public.shield_assessments a
        where a.id = shield_evidence_reviews.assessment_id
          and a.user_id = (select auth.uid())
      )
    )
    or exists (
      select 1
      from public.shield_assessments a
      join public.shield_reviewer_authorizations g
        on g.assessment_id = a.id
       and g.owner_id = a.user_id
       and g.reviewer_id = (select auth.uid())
       and g.revoked_at is null
      where a.id = shield_evidence_reviews.assessment_id
        and a.user_id = shield_evidence_reviews.user_id
        and a.status <> 'archived'
        and (a.authorization_expires_at is null
          or a.authorization_expires_at >= current_date)
    )
  );

create policy "Owners insert self-attested Shield evidence"
  on public.shield_evidence_reviews for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and evidence_classification <> 'independently_verified'
    and exists (
      select 1 from public.shield_assessments a
      where a.id = shield_evidence_reviews.assessment_id
        and a.user_id = (select auth.uid())
    )
  );

create policy "Owners update self-attested Shield evidence"
  on public.shield_evidence_reviews for update to authenticated
  using (
    (select auth.uid()) = user_id
    and evidence_classification <> 'independently_verified'
    and exists (
      select 1 from public.shield_assessments a
      where a.id = shield_evidence_reviews.assessment_id
        and a.user_id = (select auth.uid())
    )
  )
  with check (
    (select auth.uid()) = user_id
    and evidence_classification <> 'independently_verified'
    and exists (
      select 1 from public.shield_assessments a
      where a.id = shield_evidence_reviews.assessment_id
        and a.user_id = (select auth.uid())
    )
  );

create policy "Owners delete self-attested Shield evidence"
  on public.shield_evidence_reviews for delete to authenticated
  using (
    (select auth.uid()) = user_id
    and evidence_classification <> 'independently_verified'
    and exists (
      select 1 from public.shield_assessments a
      where a.id = shield_evidence_reviews.assessment_id
        and a.user_id = (select auth.uid())
    )
  );
