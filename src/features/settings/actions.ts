"use server"

import { revalidatePath } from "next/cache"
import { getSessionUser } from "@/lib/supabase/server"
import { profileInputSchema, updateProfile } from "@/server/services/profile"

export type ProfileFormState = { ok?: boolean; message?: string; fieldErrors?: Partial<Record<string, string>> }

export async function saveProfile(_prev: ProfileFormState, formData: FormData): Promise<ProfileFormState> {
  const user = await getSessionUser()
  if (!user) return { message: "Your session ended. Sign in again." }

  const parsed = profileInputSchema.safeParse({
    display_name: formData.get("display_name"),
    headline: formData.get("headline") ?? "",
    timezone: formData.get("timezone"),
    week_start: formData.get("week_start"),
  })
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {}
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message
    return { fieldErrors }
  }
  try {
    await updateProfile(user.id, parsed.data)
  } catch {
    return { message: "Could not save. Try again." }
  }
  revalidatePath("/", "layout")
  return { ok: true }
}
