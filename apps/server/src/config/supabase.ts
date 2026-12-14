import { createClient } from "@supabase/supabase-js";
import type { ServerEnv } from "./env";

export function createSupabaseAdmin(env: ServerEnv) {
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}
