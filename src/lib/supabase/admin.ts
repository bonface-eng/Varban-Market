import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getSupabasePublicConfig, getSupabaseSecretKey } from "./config";

/** Privileged client for trusted server code only. Never import into client modules. */
export function createAdminClient() {
  const { url } = getSupabasePublicConfig();
  return createSupabaseClient(url, getSupabaseSecretKey(), {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}
