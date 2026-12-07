-- Independent Shield reviewer authorization and immutable verification history.
create table if not exists public.shield_reviewer_authorizations (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.shield_assessments(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  reviewer_id uuid not null references auth.users(id) on delete cascade,
  authorization_note text not null check (char_length(btrim(authorization_note)) between 1 and 1000),
  authorized_at timestamptz not null default now(),
  revoked_at timestamptz,
  constraint shield_reviewer_not_owner check (owner_id <> reviewer_id)
);
create unique index if not exists shield_reviewer_authorizations_active_key
  on public.shield_reviewer_authorizations(assessment_id, reviewer_id)
  where revoked_at is null;
create index if not exists shield_reviewer_authorizations_reviewer_idx
  on public.shield_reviewer_authorizations(reviewer_id, assessment_id)
  where revoked_at is null;

alter table public.shield_reviewer_authorizations enable row level security;
drop policy if exists "Owners and reviewers read Shield reviewer grants" on public.shield_reviewer_authorizations;
create policy "Owners and reviewers read Shield reviewer grants"
  on public.shield_reviewer_authorizations for select to authenticated
  using ((select auth.uid()) = owner_id or (select auth.uid()) = reviewer_id);
revoke insert, update, delete, truncate, references, trigger
  on public.shield_reviewer_authorizations from anon, authenticated;
grant select on public.shield_reviewer_authorizations to authenticated;

create table if not exists public.shield_verification_events (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null,
  evidence_review_id uuid not null,
  owner_id uuid not null,
  verifier_id uuid not null,
  action text not null check (action in ('independently_verified')),
  evidence_snapshot jsonb not null,
  verification_note text not null check (char_length(btrim(verification_note)) between 1 and 2000),
  created_at timestamptz not null default now(),
  constraint shield_verification_not_self check (owner_id <> verifier_id)
);
create index if not exists shield_verification_events_assessment_idx
  on public.shield_verification_events(assessment_id, created_at desc);
create index if not exists shield_verification_events_verifier_idx
  on public.shield_verification_events(verifier_id, created_at desc);
alter table public.shield_verification_events enable row level security;
drop policy if exists "Owners and verifiers read Shield verification history" on public.shield_verification_events;
create policy "Owners and verifiers read Shield verification history"
  on public.shield_verification_events for select to authenticated
  using ((select auth.uid()) = owner_id or (select auth.uid()) = verifier_id);
revoke insert, update, delete, truncate, references, trigger
  on public.shield_verification_events from anon, authenticated;
grant select on public.shield_verification_events to authenticated;

create or replace function public.authorize_shield_reviewer(
  p_assessment_id uuid, p_reviewer_id uuid, p_authorization_note text
) returns uuid
language plpgsql security definer set search_path to ''
as $function$
declare
  v_owner_id uuid := auth.uid();
  v_authorization_id uuid;
begin
  if v_owner_id is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if p_reviewer_id is null or p_reviewer_id = v_owner_id
     or p_authorization_note is null
     or char_length(btrim(p_authorization_note)) not between 1 and 1000 then
    raise exception 'invalid reviewer authorization' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.shield_assessments a
    where a.id = p_assessment_id and a.user_id = v_owner_id
      and a.status <> 'archived'
      and (a.authorization_expires_at is null or a.authorization_expires_at >= current_date)
  ) then
    raise exception 'assessment not found or authorization expired' using errcode = '42501';
  end if;
  insert into public.shield_reviewer_authorizations
    (assessment_id, owner_id, reviewer_id, authorization_note, authorized_at, revoked_at)
  values (p_assessment_id, v_owner_id, p_reviewer_id, btrim(p_authorization_note), now(), null)
  on conflict (assessment_id, reviewer_id) where revoked_at is null
  do update set authorization_note = excluded.authorization_note, authorized_at = now()
  returning id into v_authorization_id;
  return v_authorization_id;
end;
$function$;

create or replace function public.revoke_shield_reviewer(
  p_assessment_id uuid, p_reviewer_id uuid
) returns boolean
language plpgsql security definer set search_path to ''
as $function$
declare
  v_owner_id uuid := auth.uid();
  v_rows integer;
begin
  if v_owner_id is null then raise exception 'authentication required' using errcode = '28000'; end if;
  update public.shield_reviewer_authorizations
    set revoked_at = now()
    where assessment_id = p_assessment_id and owner_id = v_owner_id
      and reviewer_id = p_reviewer_id and revoked_at is null;
  get diagnostics v_rows = row_count;
  return v_rows > 0;
end;
$function$;

create or replace function public.record_shield_independent_verification(
  p_evidence_review_id uuid, p_verification_note text
) returns uuid
language plpgsql security definer set search_path to ''
as $function$
declare
  v_reviewer_id uuid := auth.uid();
  v_review public.shield_evidence_reviews%rowtype;
  v_event_id uuid;
begin
  if v_reviewer_id is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if p_verification_note is null
     or char_length(btrim(p_verification_note)) not between 1 and 2000 then
    raise exception 'verification note is required' using errcode = '22023';
  end if;
  select r.* into v_review
    from public.shield_evidence_reviews r
    join public.shield_assessments a on a.id = r.assessment_id
    join public.shield_reviewer_authorizations g
      on g.assessment_id = a.id and g.owner_id = a.user_id
      and g.reviewer_id = v_reviewer_id and g.revoked_at is null
    where r.id = p_evidence_review_id
      and a.status <> 'archived'
      and (a.authorization_expires_at is null or a.authorization_expires_at >= current_date)
    for update of r;
  if not found then raise exception 'active independent reviewer authorization required' using errcode = '42501'; end if;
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
  ) returning id into v_event_id;
  return v_event_id;
end;
$function$;

revoke all on function public.authorize_shield_reviewer(uuid, uuid, text) from public, anon;
revoke all on function public.revoke_shield_reviewer(uuid, uuid) from public, anon;
revoke all on function public.record_shield_independent_verification(uuid, text) from public, anon;
grant execute on function public.authorize_shield_reviewer(uuid, uuid, text) to authenticated, service_role;
grant execute on function public.revoke_shield_reviewer(uuid, uuid) to authenticated, service_role;
grant execute on function public.record_shield_independent_verification(uuid, text) to authenticated, service_role;
