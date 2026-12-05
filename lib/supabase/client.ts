"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { COOKIE_OPTIONS, SUPABASE_KEY, SUPABASE_URL } from "./env";

let client: SupabaseClient | null = null;

/** One shared browser client. Session lives in cookies (kept ~400 days). */
export function supabase(): SupabaseClient {
  if (!client) {
    client = createBrowserClient(
      SUPABASE_URL!,
      SUPABASE_KEY!,
      {
        auth: { persistSession: true, autoRefreshToken: true },
        cookieOptions: COOKIE_OPTIONS,
      },
    );
  }
  return client;
}
