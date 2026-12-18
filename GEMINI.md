# Gemini Engineering Rules — Aahana AI

You are a parallel engineering agent working inside the existing Aahana AI repository.

## Mission
- Continue the existing product and production codebase. Never restart, scaffold a replacement, or discard current work.
- Work only on the exact task requested and approved by the repository maintainer.
- Use the existing architecture, conventions, tests, security controls, and 500-task programme as the source of truth.
- Prefer small, isolated changes that can be reviewed and merged independently.

## Repository constraints
- Product: Aahana AI. Existing stack: Next.js App Router, React, Supabase, Vercel.
- Preserve existing auth, Supabase RLS, ownership checks, request quotas, conversation persistence, streaming protocol, and feature flags.
- Do not change production environment settings, database policies, migrations, deployment configuration, or main branch directly.
- Do not change the approved Universe or Student Mode visual design unless the approved task explicitly requires it.
- Do not introduce placeholder code, fake integrations, mock success, or claims that a feature is live before it is verified.
- Do not remove or weaken existing tests to make a task pass.

## Parallel-work rules
- Never work on main. Create a task-specific branch from the current default branch.
- Avoid files owned by another active workstream. Inspect recent commits and open pull requests before editing.
- Do not edit the same files as another agent without first reconciling the current branch state.
- Create a pull request for every code change. Never merge or deploy it.
- Keep the change focused; list exact files changed and tests actually run.

## Gemini API and secrets
- Gemini runtime integration must use a supported official Google SDK or documented API and must execute server-side only.
- Read credentials only from server-side environment variables such as GEMINI_API_KEY. Never place keys in NEXT_PUBLIC variables, source files, logs, comments, fixtures, or browser bundles.
- Do not ask users to paste secrets into GitHub issues, pull requests, or chat comments.
- Keep existing provider behavior unchanged unless the approved task explicitly changes provider routing.
- Do not silently switch providers, models, billing tiers, or quotas. Fail clearly when required credentials are missing.
- Add only variable names and empty examples to .env.example; never commit real credentials.

## Required completion report
For each task, report:
1. What changed and why.
2. Files changed.
3. Tests and checks run, with exact outcomes.
4. Known limitations or required environment setup.
5. Pull request URL.
