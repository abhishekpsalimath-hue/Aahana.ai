import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { resolveAuthCallbackPath } from "@/lib/auth/auth-callback-path.mjs";

export async function GET(request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = resolveAuthCallbackPath(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, origin));
  }

  return NextResponse.redirect(new URL("/login?error=auth_callback", origin));
}
