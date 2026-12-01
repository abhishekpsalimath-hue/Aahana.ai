import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { readBoundedJson } from "@/lib/chat/bounded-json.mjs";
import { privateNoStoreHeaders } from "@/lib/http/private-response-headers.mjs";

const CATEGORIES = new Set(["personal", "preference", "project", "goal", "other"]);
const MAX_MEMORY_REQUEST_BYTES = 8 * 1024;

function memoryJson(payload, init = {}) {
  return NextResponse.json(payload, {
    ...init,
    headers: privateNoStoreHeaders(init.headers),
  });
}

async function getUser(supabase) {
  const { data: { user }, error } = await supabase.auth.getUser();
  return error || !user ? null : user;
}

async function readMemoryRequest(request) {
  try {
    return { ok: true, value: await readBoundedJson(request, MAX_MEMORY_REQUEST_BYTES) };
  } catch (error) {
    return {
      ok: false,
      response: memoryJson(
        { error: error?.status === 413 ? "Memory request is too large." : "Invalid request." },
        { status: error?.status || 400 },
      ),
    };
  }
}

export async function GET() {
  const supabase = await createClient();
  const user = await getUser(supabase);
  if (!user) return memoryJson({ error: "Please sign in." }, { status: 401 });

  const [{ data: settings, error: settingsError }, { data: memories, error: memoriesError }] = await Promise.all([
    supabase.from("user_memory_settings").select("enabled, consented_at, updated_at").eq("user_id", user.id).maybeSingle(),
    supabase.from("user_memories").select("id, content, category, source, created_at, updated_at")
      .eq("user_id", user.id).order("updated_at", { ascending: false }).limit(100),
  ]);
  if (settingsError || memoriesError) {
    console.error("Aahana memory load failed:", settingsError?.message || memoriesError?.message);
    return memoryJson({ error: "Could not load memory settings." }, { status: 500 });
  }
  return memoryJson({ enabled: settings?.enabled === true, consentedAt: settings?.consented_at || null, memories: memories || [] });
}

export async function POST(request) {
  const supabase = await createClient();
  const user = await getUser(supabase);
  if (!user) return memoryJson({ error: "Please sign in." }, { status: 401 });

  const parsed = await readMemoryRequest(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.value;

  if (body?.action === "enable" || body?.action === "disable") {
    const enabled = body.action === "enable";
    const { error } = await supabase.from("user_memory_settings").upsert({
      user_id: user.id,
      enabled,
      consented_at: enabled ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
    if (error) {
      console.error("Aahana memory consent update failed:", error.message);
      return memoryJson({ error: "Could not update memory settings." }, { status: 500 });
    }
    return memoryJson({ enabled });
  }

  const content = typeof body?.content === "string" ? body.content.trim() : "";
  const category = CATEGORIES.has(body?.category) ? body.category : "personal";
  if (!content || content.length > 1200) {
    return memoryJson({ error: "Memory must contain between 1 and 1,200 characters." }, { status: 400 });
  }
  const { data: settings, error: settingsError } = await supabase.from("user_memory_settings").select("enabled")
    .eq("user_id", user.id).maybeSingle();
  if (settingsError) {
    console.error("Aahana memory consent check failed:", settingsError.message);
    return memoryJson({ error: "Could not verify memory settings." }, { status: 500 });
  }
  if (settings?.enabled !== true) {
    return memoryJson({ error: "Turn on private memory before saving anything." }, { status: 403 });
  }
  const { data, error } = await supabase.from("user_memories")
    .insert({ user_id: user.id, content, category, source: "user" })
    .select("id, content, category, source, created_at, updated_at").single();
  if (error || !data) {
    console.error("Aahana memory save failed:", error?.message);
    return memoryJson({ error: "Could not save this memory." }, { status: 500 });
  }
  return memoryJson({ memory: data }, { status: 201 });
}

export async function DELETE(request) {
  const supabase = await createClient();
  const user = await getUser(supabase);
  if (!user) return memoryJson({ error: "Please sign in." }, { status: 401 });

  const id = new URL(request.url).searchParams.get("id");
  if (!id) return memoryJson({ error: "A memory ID is required." }, { status: 400 });
  let deletion = supabase.from("user_memories").delete({ count: "exact" }).eq("user_id", user.id);
  if (id !== "all") deletion = deletion.eq("id", id);
  const { error, count } = await deletion;
  if (error) {
    console.error("Aahana memory delete failed:", error.message);
    return memoryJson({ error: "Could not delete this memory." }, { status: 500 });
  }
  return memoryJson({ deleted: true, count: count ?? null });
}
