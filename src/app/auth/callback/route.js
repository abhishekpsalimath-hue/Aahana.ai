import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { resolveAuthCallbackResult } from "@/lib/auth/auth-callback-path.mjs";

export async function GET(request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next");
  let exchangeError = null;

  if (code) {
    try {
      const supabase = await createClient();
      const result = await supabase.auth.exchangeCodeForSession(code);
      exchangeError = result?.error ?? null;
    } catch {
      exchangeError = new Error("callback_exchange_failed");
    }
  }

  const destination = resolveAuthCallbackResult({ code, exchangeError, next });
  return NextResponse.redirect(new URL(destination, origin));
}
