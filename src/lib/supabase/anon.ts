import "server-only"
import { io } from "next/cache"
import { createClient } from "@supabase/supabase-js"
import { env } from "@/lib/env"

/**
 * Publishable-key client with no session. Assistant routes use it to call
 * agent_dispatch(). It cannot read another tenant's rows: the function
 * writes only the user id stored on the matching grant.
 */
export async function createAnonClient() {
  await io()
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
