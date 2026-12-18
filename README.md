# Aahana AI

Aahana is a standalone general-purpose AI assistant product. It is separate from BuTTi, BANDI and Savora.

## Stack
- Next.js App Router
- Supabase for authentication and persisted user data
- Vercel for hosting and AI Gateway
- Server-side streaming chat through the Vercel AI Gateway-compatible endpoint

## Local setup
1. Install Node.js 22 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local` and fill in the Supabase project values.
4. Run `npm run dev`.

## Production checks
- Production URL: https://aahana-ai.vercel.app
- AI generation is feature-flagged by `AAHANA_AI_ENABLED=true` and requires a working Vercel OIDC token plus `AAHANA_MODEL`.
- The production deployment can build successfully while the authenticated AI request path is still unverified. Verify a signed-in prompt end-to-end before describing AI generation as operational.
- Signup email delivery depends on valid transactional SMTP settings in Supabase Auth. Keep email confirmation enabled; never put SMTP credentials in source control.
- Do not commit secrets or service-role keys.
- All user-owned data access must be protected by Supabase RLS and server-side ownership checks.
- Do not claim reminders, file understanding, file generation, image/video generation, app deployment, or external actions are available until each capability is implemented and verified.

## Current workspace capabilities
- Private user accounts and sign-in
- Conversation history and project workspaces
- Private file upload and storage metadata
- Five assistant modes: Solve, Create, Write, Build and Improve
- Multilingual voice input/output where supported by the user's browser and installed speech services
- Broad reasoning and uncertainty guidance
- Opt-in private user memory with account-scoped retrieval, manual save/delete, and RLS ownership policies
- Intent-triggered live web research through Tavily when `TAVILY_API_KEY` is configured; citations are linked in answers and search failure is handled honestly
- Automatic memory extraction is not yet implemented
- Basic chat is not subject to a product-level daily question quota; provider capacity, rate limits and abuse safeguards still apply
- Offline arithmetic fallback for supported expressions when AI service calls fail

## Product modes
Solve · Create · Write · Build · Improve


## AI provider configuration

Aahana keeps provider selection server-side. Set `AAHANA_AI_PROVIDER` to `groq`, `gemini`, or `vercel`; keep `AAHANA_AI_ENABLED=false` until credentials and signed-in end-to-end tests are verified.

For the direct Gemini Developer API, set `GEMINI_API_KEY` as a server-only Vercel environment variable and optionally set `AAHANA_GEMINI_MODEL` (default: `gemini-3.8-flash`). Do not use a `NEXT_PUBLIC_` variable for this key. The Gemini provider uses Google's documented OpenAI-compatible streaming endpoint, preserving Aahana's existing chat streaming and conversation persistence contract.

For Gemini's GitHub coding assistant, add `GEMINI_API_KEY` as a GitHub Actions repository secret. Maintainers can comment `@gemini-cli <request>` on an issue or pull request to request read-only repository analysis and an implementation plan. Automated code execution and the `/approve` command are intentionally disabled until the approval verifier and least-privilege execution boundary are fully validated.
