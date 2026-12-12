"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { getSessionUser } from "@/lib/supabase/server"
import { createInterview, interviewInputSchema, setInterviewOutcome, setInterviewStatus } from "@/server/services/interviews"

export type InterviewFormState = { ok?: boolean; message?: string }

export async function scheduleInterview(_prev: InterviewFormState, formData: FormData): Promise<InterviewFormState> {
  const user = await getSessionUser()
  if (!user) return { message: "Your session ended. Sign in again." }
  const parsed = interviewInputSchema.safeParse({
    applicationId: formData.get("applicationId"),
    title: formData.get("title"),
    kind: formData.get("kind"),
    date: formData.get("date"),
    start: formData.get("start"),
    end: formData.get("end"),
    timezone: formData.get("timezone"),
    location: formData.get("location") ?? "",
    meetingUrl: formData.get("meetingUrl") ?? "",
    contactId: formData.get("contactId") ?? "",
    prep: formData.get("prep") ?? "",
  })
  if (!parsed.success) return { message: parsed.error.issues[0]?.message ?? "Check the interview details." }
  try {
    const result = await createInterview(user.id, parsed.data)
    if ("error" in result) return { message: result.error }
  } catch {
    return { message: "Could not schedule the interview. Try again." }
  }
  revalidatePath(`/pipeline/${parsed.data.applicationId}`)
  revalidatePath("/calendar")
  revalidatePath("/today")
  return { ok: true }
}

const outcomeSchema = z.object({
  id: z.uuid(),
  applicationId: z.uuid(),
  outcome: z.string().max(100_000, "Use at most 100000 characters."),
})

export async function saveInterviewOutcome(_prev: InterviewFormState, formData: FormData): Promise<InterviewFormState> {
  const user = await getSessionUser()
  if (!user) return { message: "Your session ended. Sign in again." }
  const parsed = outcomeSchema.safeParse({
    id: formData.get("id"),
    applicationId: formData.get("applicationId"),
    outcome: formData.get("outcome") ?? "",
  })
  if (!parsed.success) return { message: parsed.error.issues[0]?.message ?? "Check the notes." }
  const outcome = parsed.data.outcome.trim() ? parsed.data.outcome.trim() : null
  try {
    const saved = await setInterviewOutcome(user.id, parsed.data.id, outcome)
    if (!saved) return { message: "Could not save the notes. Try again." }
  } catch {
    return { message: "Could not save the notes. Try again." }
  }
  revalidatePath(`/pipeline/${parsed.data.applicationId}`)
  return { ok: true }
}

const statusSchema = z.object({
  id: z.uuid(),
  applicationId: z.uuid(),
  status: z.enum(["scheduled", "completed", "cancelled"]),
})

export async function updateInterviewStatus(formData: FormData) {
  const user = await getSessionUser()
  if (!user) return
  const parsed = statusSchema.safeParse({
    id: formData.get("id"),
    applicationId: formData.get("applicationId"),
    status: formData.get("status"),
  })
  if (!parsed.success) return
  await setInterviewStatus(user.id, parsed.data.id, parsed.data.status)
  revalidatePath(`/pipeline/${parsed.data.applicationId}`)
  revalidatePath("/calendar")
  revalidatePath("/today")
}
