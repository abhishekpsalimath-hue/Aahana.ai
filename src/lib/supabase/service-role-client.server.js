import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Service-role client for trusted server-only persistence operations.
 * Never import this module from a Client Component or expose its key to a browser.
 */
export function createServiceRoleClient(env = process.env) {
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY;
  if (typeof url !== "string" || !url || typeof serviceRoleKey !== "string" || !serviceRoleKey) {
    throw new Error("Trusted Supabase server credentials are not configured.");
  }
  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}
