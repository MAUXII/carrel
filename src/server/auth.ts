import "server-only"
import { redirect } from "next/navigation"
import { getSessionUser } from "@/lib/supabase/server"

/** Data Access Layer entry: the verified user, or a redirect to sign-in. Call inside a Suspense boundary. */
export async function requireUser() {
  const user = await getSessionUser()
  if (!user) redirect("/sign-in")
  return user
}
