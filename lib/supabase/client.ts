"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/** One shared browser client. Session lives in cookies (kept ~400 days). */
export function supabase(): SupabaseClient {
  if (!client) {
    client = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)!,
      {
        auth: { persistSession: true, autoRefreshToken: true },
        cookieOptions: {
          maxAge: 60 * 60 * 24 * 400, // as long as browsers allow
          sameSite: "lax",
          path: "/",
        },
      },
    );
  }
  return client;
}
