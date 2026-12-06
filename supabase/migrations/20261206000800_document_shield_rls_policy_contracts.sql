comment on policy "Owners and authorized reviewers read Shield assessments" on public.shield_assessments is
  'Owners read their own assessments. A reviewer may read only an unarchived, unexpired assessment with an active owner-issued reviewer grant.';

comment on policy "Owners and authorized reviewers read Shield evidence" on public.shield_evidence_reviews is
  'Owners can read all evidence, including independently verified records. Authorized reviewers can read only evidence attached to their active, unexpired assessment grant.';

comment on policy "Owners insert self-attested Shield evidence" on public.shield_evidence_reviews is
  'Owners may create only self-attested evidence for their own assessments; independent verification is RPC-only.';

comment on policy "Owners update self-attested Shield evidence" on public.shield_evidence_reviews is
  'Owners may update only self-attested evidence for their own assessments; independently verified evidence is immutable to clients.';

comment on policy "Owners delete self-attested Shield evidence" on public.shield_evidence_reviews is
  'Owners may delete only self-attested evidence for their own assessments; independently verified evidence is immutable to clients.';
