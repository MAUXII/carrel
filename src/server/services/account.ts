import "server-only"
import { createClient } from "@/lib/supabase/server"

/**
 * Deletes the signed-in user's account (D-20). Document files go first, through the
 * Storage API with the user's own session (RLS: documents_delete_own); then
 * delete_my_account() removes auth.users and every row by cascade.
 */
export async function deleteAccount(userId: string) {
  const db = await createClient()
  const bucket = db.storage.from("documents")
  for (;;) {
    const listed = await bucket.list(userId, { limit: 100 })
    if (listed.error) throw new Error(`documents.storage.list failed: ${listed.error.message}`)
    const paths = (listed.data ?? []).filter((f) => f.id).map((f) => `${userId}/${f.name}`)
    if (paths.length === 0) break
    const removed = await bucket.remove(paths)
    if (removed.error) throw new Error(`documents.storage.remove failed: ${removed.error.message}`)
  }
  const { error } = await db.rpc("delete_my_account")
  if (error) throw new Error(`delete_my_account failed: ${error.code ?? error.message}`)
  // The user no longer exists; clear this browser's session cookies.
  await db.auth.signOut({ scope: "local" }).catch(() => {})
}
