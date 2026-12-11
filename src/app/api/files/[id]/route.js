import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createFileAccessHandlers } from "@/lib/files/file-access-handler.mjs";

const handlers = createFileAccessHandlers({
  createClient,
  json: (body, init) => NextResponse.json(body, init),
});

export const GET = handlers.GET;
export const DELETE = handlers.DELETE;
