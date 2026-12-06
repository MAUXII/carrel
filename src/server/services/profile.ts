import "server-only"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"

export type Profile = {
  user_id: string
  display_name: string | null
  headline: string | null
  timezone: string
  week_start: number
}

export const profileInputSchema = z.object({
  display_name: z.string().trim().min(1, "Enter a name.").max(80, "Use at most 80 characters."),
  headline: z.string().trim().max(140, "Use at most 140 characters.").transform((v) => v || null),
  timezone: z.string().refine(isValidTimeZone, "Choose a valid time zone."),
  week_start: z.coerce.number().int().refine((n) => n === 0 || n === 1, "Choose Sunday or Monday."),
})
export type ProfileInput = z.infer<typeof profileInputSchema>

export function isValidTimeZone(tz: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz })
    return true
  } catch {
    return false
  }
}

/** Reads the signed-in user's profile. RLS limits the result to their own row. */
export async function getProfile(userId: string): Promise<Profile | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("profiles")
    .select("user_id, display_name, headline, timezone, week_start")
    .eq("user_id", userId)
    .maybeSingle()
  if (error) throw new Error(`profiles.select failed: ${error.code ?? error.message}`)
  return data as Profile | null
}

export async function updateProfile(userId: string, input: ProfileInput) {
  const supabase = await createClient()
  const { error } = await supabase.from("profiles").update(input).eq("user_id", userId)
  if (error) throw new Error(`profiles.update failed: ${error.code ?? error.message}`)
}
