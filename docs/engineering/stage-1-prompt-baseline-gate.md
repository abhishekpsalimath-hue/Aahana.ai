# Stage 1 — Core Assistant Prompt Baseline Gate

Status: **baseline reconstruction in progress — no prompt refactor started**

## Immutable source baseline

- Production baseline commit: `5276ca5ea73aaf6c5283e7e81c69b4124fbab9bb`
- Source: `src/app/api/chat/route.js`
- Source blob SHA fetched from `main`: `1127f9237dc33b0321e6143dd8658b47997e9510`
- Package test command: `node --test`
- Package build command: `npm test && next build`

The prompt is assembled inline in `POST` as an array joined with one space. It contains static instruction blocks plus dynamic contributions from `getKnowledgeDepthGuidance(mode)`, `getLanguageGuidance(prompt)`, the selected mode, and the Build-only conditional blocks.

## Required compatibility boundary

Stage 1 must preserve the exact final system-prompt bytes for every covered input. It must not change:
- Student Mode / `learn` behaviour or its separate message handling.
- Private-memory retrieval, opt-in checks, account scoping, or message placement.
- Research intent, retrieval, citation/source handling, or message placement.
- Conversation history selection, ordering, bounds, or image-message handling.
- Provider selection, provider calls, auth, Supabase queries, environment variables, or route responses.
- Any creative-generation or autonomous-agent execution path.

Only the prompt's organisation into named, composable blocks is in scope.

## Snapshot matrix to capture before refactoring

The proposed 72-case matrix is 12 prompt scenarios across each of the six API modes:
`solve`, `create`, `write`, `build`, `improve`, and `learn`.

The 12 scenarios must cover:
1. English plain-language prompt.
2. Kannada native script.
3. Kannada Latin transliteration.
4. Hindi native script.
5. Tamil native script.
6. Telugu native script.
7. Malayalam native script.
8. Mixed English + regional-language prompt.
9. Ambiguous short follow-up.
10. Technical/coding prompt.
11. Current-information/research-intent prompt.
12. Creative/image/video/3D prompt.

Each case records the exact composed system prompt, byte length, SHA-256, selected mode, and language-guidance output. The fixture must not contain user data, credentials, conversation history, or private memories.

## Evidence status and blocker

- The source route was fetched successfully from `main`; its current blob SHA is recorded above.
- The repository's package scripts confirm the native test runner is Node's built-in test runner.
- The previously mentioned `eval/offline-harness` branch and `evals/` directory were not found during the earlier repository inspection. The claimed 440/440 result is therefore **unverified** and is not accepted as a baseline.
- The GitHub code-search endpoint did not return the previously referenced assistant-evaluation files in this pass. Their paths and current existence must be resolved from the actual repository tree before relying on them.
- The exact golden snapshots have **not** been captured yet. Do not claim the 72-case gate is complete.

## Safe next sequence

1. Reconfirm the full source tree and all existing prompt-related tests from the pinned baseline.
2. Identify a no-behaviour-change way to execute the existing prompt composition and capture the 72 outputs. If that requires a test seam, isolate it and prove the route's current output is unchanged before modularising.
3. Commit the baseline fixtures and capture script on this branch.
4. Run `node --test`, lint, and production build in CI; inspect all results.
5. Only after snapshots exist, move prompt strings into named blocks and compose them in the original order.
6. Run byte-for-byte equality against all 72 fixtures. Any difference is a failure requiring investigation, not an acceptable cleanup.

## Parallel workstream boundaries

- **Core Assistant:** active; Stage 1 baseline gate only until snapshots are captured.
- **Creative Intelligence:** audit existing generation routes, provider adapters, validation, cancellation, output persistence, and UI contracts. Do not activate providers, change credentials, or modify generation behaviour in parallel with the prompt baseline.
- **Autonomous Aahana Agent:** audit current task queue/worker boundaries, owner approval gates, allowed write paths, audit trail, cancellation, and isolation. No task execution or permission expansion.
- **Universe:** parked behind the three current priorities.
- **Student Mode:** frozen; no changes.

## Release controls

This branch is isolated from production. No merge, deployment, provider activation, auth/configuration change, migration, or modification of existing users/data/settings is authorised by this Stage 1 approval.
