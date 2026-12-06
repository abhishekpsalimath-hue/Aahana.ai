-- Permit explicitly authorized Shield reviewers to read only the assessment
-- and evidence records they have been invited to verify. No write access is granted.
drop policy if exists "Authorized reviewers read Shield assessments" on public.shield_assessments;
create policy "Authorized reviewers read Shield assessments"
  on public.shield_assessments for select to authenticated
  using (
    exists (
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

drop policy if exists "Authorized reviewers read Shield evidence" on public.shield_evidence_reviews;
create policy "Authorized reviewers read Shield evidence"
  on public.shield_evidence_reviews for select to authenticated
  using (
    exists (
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
