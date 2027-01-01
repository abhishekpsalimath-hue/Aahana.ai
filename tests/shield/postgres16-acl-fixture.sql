-- Ephemeral PostgreSQL 16 fixture. Runs only in GitHub Actions service container.
CREATE ROLE anon;
CREATE ROLE authenticated;
CREATE ROLE service_role;
CREATE ROLE fixture_owner;

GRANT CREATE ON SCHEMA public TO fixture_owner;

ALTER DEFAULT PRIVILEGES FOR ROLE fixture_owner IN SCHEMA public
  GRANT SELECT ON TABLES TO anon WITH GRANT OPTION;

SET ROLE fixture_owner;
CREATE TABLE public.shield_assessments (id integer primary key);
CREATE TABLE public.shield_evidence_reviews (id integer primary key);
CREATE TABLE public.shield_reviewer_authorizations (id integer primary key);
CREATE TABLE public.shield_verification_events (id integer primary key);
RESET ROLE;

ALTER TABLE public.shield_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shield_evidence_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shield_reviewer_authorizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shield_verification_events ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.shield_assessments TO anon WITH GRANT OPTION;
GRANT INSERT ON public.shield_assessments TO authenticated;
