"use server"

import { redirect } from "next/navigation"
import { getSessionUser } from "@/lib/supabase/server"
import { deleteAccount } from "@/server/services/account"
import { CONFIRM_PHRASE } from "./constants"

export type DeleteState = { error?: string }

export async function deleteAccountAction(_prev: DeleteState, formData: FormData): Promise<DeleteState> {
  const user = await getSessionUser()
  if (!user) return { error: "Your session ended. Sign in again." }
  if (String(formData.get("confirm") ?? "").trim().toLowerCase() !== CONFIRM_PHRASE) {
    return { error: `Type “${CONFIRM_PHRASE}” to confirm.` }
  }
  try {
    await deleteAccount(user.id)
  } catch {
    return { error: "Your account could not be deleted. Nothing was removed from your data. Try again." }
  }
  redirect("/account-deleted")
}
