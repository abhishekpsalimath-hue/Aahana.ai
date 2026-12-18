import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { reserveDailyAiRequest } from "@/lib/chat/ai-request-quota.mjs";
import { persistGeneratedVideoArtifact } from "@/lib/creative/video-artifact-persistence.mjs";
import { createVideoGenerationHandler } from "@/lib/creative/video-generation-handler.mjs";

export const runtime = "nodejs";
export const maxDuration = 180;

export const POST = createVideoGenerationHandler({
  createClient,
  reserveDailyAiRequest,
  persistGeneratedVideoArtifact,
  fetchImpl: (...args) => fetch(...args),
  getEnv: () => process.env,
  json: (body, init) => NextResponse.json(body, init),
  logger: console,
});
