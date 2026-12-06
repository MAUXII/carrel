import { AppShell } from "@/features/shell/app-shell"
import { getSessionUser } from "@/lib/supabase/server"
import { getProfile } from "@/server/services/profile"

type ShellUser = { name: string; email: string | null }

/** Narrow user for the shell chrome. Pages do their own auth check; the proxy redirects signed-out visitors. */
async function getShellUser(): Promise<ShellUser> {
  const user = await getSessionUser()
  if (!user) return { name: "Signed out", email: null }
  const profile = await getProfile(user.id).catch(() => null)
  return { name: profile?.display_name || user.email?.split("@")[0] || "You", email: user.email }
}

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  // Not awaited: the shell renders instantly and the account menu streams in.
  return <AppShell userPromise={getShellUser()}>{children}</AppShell>
}
