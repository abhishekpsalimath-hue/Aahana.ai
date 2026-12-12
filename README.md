# Aahana AI

Aahana is a standalone general-purpose AI assistant product. It is separate from BuTTi, BANDI and Savora.

## Stack
- Next.js App Router
- Supabase for authentication and persisted user data
- Vercel for hosting and AI Gateway
- Server-side streaming chat through the OpenAI-compatible provider endpoint

## Local setup
1. Install Node.js 22 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local` and fill in the Supabase project values.
4. Run `npm run dev`.

## Production checks
- Production URL: https://aahana-ai.vercel.app
- Chat is gated by `AAHANA_AI_ENABLED=true`.
- The current chat route defaults to the Groq provider and requires `GROQ_API_KEY`; a non-Groq provider path uses Vercel OIDC authentication and `AAHANA_MODEL`.
- A successful deployment build does not prove that signed-in AI requests work. Verify a signed-in prompt end-to-end before describing AI generation as operational.
- The chat route enforces a server-side limit of 10 AI requests per user per India calendar day through `reserve_my_ai_request`. Provider capacity and rate limits also apply.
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
- Offline arithmetic fallback for supported expressions when AI service calls fail

## Product modes
Solve · Create · Write · Build · Improve
