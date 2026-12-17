"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { getSessionUser } from "@/lib/supabase/server"
import { decideClaims, type ClaimDecision } from "@/server/services/claims"

const ids = z.array(z.uuid()).min(1).max(100)

async function decide(raw: string[], verdict: "confirm" | "reject"): Promise<ClaimDecision | { error: string }> {
  const user = await getSessionUser()
  if (!user) return { error: "Your session ended. Sign in again." }
  const parsed = ids.safeParse(raw)
  if (!parsed.success) return { error: "Choose up to 100 claims." }
  try {
    const result = await decideClaims(parsed.data, verdict)
    revalidatePath("/inbox")
    revalidatePath("/pipeline")
    revalidatePath("/today")
    return result
  } catch {
    return { error: verdict === "confirm" ? "Could not confirm. Try again." : "Could not reject. Try again." }
  }
}

export async function confirmClaims(raw: string[]) {
  return decide(raw, "confirm")
}

export async function rejectClaims(raw: string[]) {
  return decide(raw, "reject")
}
