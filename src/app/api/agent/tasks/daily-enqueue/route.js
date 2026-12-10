import { NextResponse } from "next/server";
import { verifyAahanaGitHubActionsRequest } from "@/lib/build/github-actions-oidc.mjs";
import {
  aahanaCodingWorkerEnvironmentReady,
  aahanaWorkerFlagsEnabled,
  createAahanaWorkerTaskRepository,
  getAahanaWorkerOwnerId,
} from "@/lib/build/aahana-worker-route-runtime.mjs";
import { persistDailyAutonomousQueue } from "@/lib/build/daily-autonomous-queue.mjs";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const json = (body, status = 200) => NextResponse.json(body, {
  status,
  headers: { "Cache-Control": "private, no-store" },
});

function indiaDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return values.year + "-" + values.month + "-" + values.day;
}

export async function POST(request) {
  try {
    await verifyAahanaGitHubActionsRequest(request, {
      workflowFile: "aahana-daily-50-queue.yml",
    });
    if (!aahanaCodingWorkerEnvironmentReady() || !aahanaWorkerFlagsEnabled() || process.env.AAHANA_DAILY_QUEUE_ENABLED !== "true") {
      return json({ status: "disabled", persisted: false });
    }
    const repository = createAahanaWorkerTaskRepository();
    const result = await persistDailyAutonomousQueue({
      repository,
      ownerId: getAahanaWorkerOwnerId(),
      date: indiaDate(),
      now: Date.now(),
    });
    return json(result);
  } catch (error) {
    console.error("Aahana daily queue persistence failed:", error?.message || "unknown error");
    return json({ error: "Aahana could not safely persist the daily 50-task queue." }, 503);
  }
}
