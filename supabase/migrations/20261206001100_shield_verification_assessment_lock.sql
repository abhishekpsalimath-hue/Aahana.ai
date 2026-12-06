-- Serialize independent verification with owner changes to the assessment's
-- archive/expiry state. Locking only the evidence and reviewer grant leaves a
-- race where an owner can archive or expire the assessment during certification.
create or replace function public.record_shield_independent_verification(
  p_evidence_review_id uuid,
  p_verification_note text
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_reviewer_id uuid := auth.uid();
  v_review public.shield_evidence_reviews%rowtype;
  v_event_id uuid;
begin
  if v_reviewer_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if p_verification_note is null
     or char_length(btrim(p_verification_note)) not between 1 and 2000 then
    raise exception 'verification note is required' using errcode = '22023';
  end if;

  select r.* into v_review
    from public.shield_evidence_reviews r
    join public.shield_assessments a
      on a.id = r.assessment_id and r.user_id = a.user_id
    join public.shield_reviewer_authorizations g
      on g.assessment_id = a.id and g.owner_id = a.user_id
      and g.reviewer_id = v_reviewer_id and g.revoked_at is null
    where r.id = p_evidence_review_id
      and a.status <> 'archived'
      and (a.authorization_expires_at is null or a.authorization_expires_at >= current_date)
    for update of a, r, g;

  if not found then
    raise exception 'active independent reviewer authorization required' using errcode = '42501';
  end if;
  if v_review.user_id = v_reviewer_id then
    raise exception 'self-verification is not permitted' using errcode = '42501';
  end if;

  update public.shield_evidence_reviews
    set evidence_classification = 'independently_verified',
        verifier_id = v_reviewer_id,
        verification_note = btrim(p_verification_note),
        updated_at = now()
    where id = v_review.id;

  insert into public.shield_verification_events
    (assessment_id, evidence_review_id, owner_id, verifier_id, action, evidence_snapshot, verification_note)
  values (
    v_review.assessment_id, v_review.id, v_review.user_id, v_reviewer_id,
    'independently_verified',
    jsonb_build_object(
      'control_id', v_review.control_id,
      'review_status', v_review.review_status,
      'evidence_reference', v_review.evidence_reference,
      'evidence_classification', 'independently_verified'
    ),
    btrim(p_verification_note)
  )
  returning id into v_event_id;

  return v_event_id;
end;
$function$;

revoke all on function public.record_shield_independent_verification(uuid, text) from public, anon;
grant execute on function public.record_shield_independent_verification(uuid, text) to authenticated, service_role;

do $verification$
declare
  v_definition text;
begin
  select pg_get_functiondef('public.record_shield_independent_verification(uuid, text)'::regprocedure)
    into v_definition;
  if position('FOR UPDATE OF a, r, g' in upper(v_definition)) = 0 then
    raise exception 'Shield verification must lock the assessment, evidence, and reviewer grant';
  end if;
end;
$verification$;
