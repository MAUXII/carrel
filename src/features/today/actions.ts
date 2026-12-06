"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { dateKeyToInstant } from "@/lib/dates"
import { getSessionUser } from "@/lib/supabase/server"
import { getProfile } from "@/server/services/profile"
import { createTask, newTaskSchema, setTaskCompleted } from "@/server/services/tasks"

export type AddTaskState = { ok?: boolean; message?: string; fieldErrors?: Partial<Record<"title" | "due_on", string>> }

export async function addTask(_prev: AddTaskState, formData: FormData): Promise<AddTaskState> {
  const user = await getSessionUser()
  if (!user) return { message: "Your session ended. Sign in again." }
  const parsed = newTaskSchema.safeParse({ title: formData.get("title"), due_on: formData.get("due_on") })
  if (!parsed.success) {
    const fieldErrors: AddTaskState["fieldErrors"] = {}
    for (const i of parsed.error.issues) fieldErrors[i.path[0] as "title" | "due_on"] ??= i.message
    return { fieldErrors }
  }
  const profile = await getProfile(user.id)
  const dueAt = dateKeyToInstant(parsed.data.due_on, profile?.timezone ?? "UTC")
  if (!dueAt) return { fieldErrors: { due_on: "Choose a valid date." } }
  try {
    await createTask(user.id, { title: parsed.data.title, dueAt })
  } catch {
    return { message: "Could not add the task. Try again." }
  }
  revalidatePath("/today")
  return { ok: true }
}

const toggleSchema = z.object({ id: z.uuid(), completed: z.boolean() })

export async function toggleTask(id: string, completed: boolean) {
  const user = await getSessionUser()
  if (!user) throw new Error("Not signed in")
  const input = toggleSchema.parse({ id, completed })
  await setTaskCompleted(user.id, input.id, input.completed)
  revalidatePath("/today")
}
