"use server"

import { revalidatePath } from "next/cache"
import { getSessionUser } from "@/lib/supabase/server"
import { revokeFeed, rotateFeed, setFeedDetails } from "@/server/services/calendar"

export type FeedState = { token?: string; message?: string }

export async function createFeed(_prev: FeedState, formData: FormData): Promise<FeedState> {
  const user = await getSessionUser()
  if (!user) return { message: "Your session ended. Sign in again." }
  const includeDetails = formData.get("includeDetails") === "on"
  try {
    const token = await rotateFeed(user.id, includeDetails)
    revalidatePath("/settings")
    return { token }
  } catch {
    return { message: "Could not create the calendar feed. Try again." }
  }
}

export async function updateFeedDetails(formData: FormData) {
  const user = await getSessionUser()
  if (!user) return
  await setFeedDetails(formData.get("includeDetails") === "on")
  revalidatePath("/settings")
}

export async function revokeCalendarFeed() {
  const user = await getSessionUser()
  if (!user) return
  await revokeFeed()
  revalidatePath("/settings")
}
