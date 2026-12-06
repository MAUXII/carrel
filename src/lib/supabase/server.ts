import "server-only"
import { cookies } from "next/headers"
import { io } from "next/cache"
import { createServerClient } from "@supabase/ssr"
import { env } from "@/lib/env"

/**
 * User-scoped server client for Server Components, Server Actions and Route Handlers.
 * Never uses the secret key, so RLS always applies.
 */
export async function createClient() {
  const cookieStore = await cookies()
  // supabase-js reads Date.now() while loading the session: keep that out of the prerendered shell.
  await io()
  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
        } catch {
          // Called from a Server Component: cookies are read-only there. The proxy refreshes sessions.
        }
      },
    },
  })
}

/** Returns the signed-in user's id and email from verified JWT claims, or null. */
export async function getSessionUser() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const claims = data?.claims
  if (!claims?.sub) return null
  return { id: claims.sub, email: typeof claims.email === "string" ? claims.email : null }
}
