"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseEnvironment } from "@/lib/supabase/env";

let supabase: SupabaseClient | undefined;

export function getSupabaseBrowserClient(): SupabaseClient {
  if (!supabase) {
    const { url, anonKey } = getSupabaseEnvironment();
    supabase = createBrowserClient(url, anonKey);
  }

  return supabase;
}
