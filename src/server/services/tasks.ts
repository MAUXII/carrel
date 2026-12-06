import "server-only"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"

export const newTaskSchema = z.object({
  title: z.string().trim().min(1, "Enter a task.").max(200, "Use at most 200 characters."),
  due_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date."),
})

/** Creates an all-day task due at local midnight of `dueAt`. Records the activity event. */
export async function createTask(userId: string, input: { title: string; dueAt: Date }) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("tasks")
    .insert({ user_id: userId, title: input.title, kind: "todo", due_at: input.dueAt.toISOString(), all_day: true })
    .select("id")
    .single()
  if (error) throw new Error(`tasks.insert failed: ${error.code ?? error.message}`)
  await logActivity(userId, "task", data.id, "task.created", { title: input.title })
  return data.id as string
}

export async function setTaskCompleted(userId: string, taskId: string, completed: boolean) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("tasks")
    .update({ completed_at: completed ? new Date().toISOString() : null })
    .eq("id", taskId)
    .select("id")
  if (error) throw new Error(`tasks.update failed: ${error.code ?? error.message}`)
  if (!data?.length) throw new Error("tasks.update matched no row")
  await logActivity(userId, "task", taskId, completed ? "task.completed" : "task.reopened", {})
}

async function logActivity(userId: string, subjectType: string, subjectId: string, action: string, changes: Record<string, unknown>) {
  const supabase = await createClient()
  const { error } = await supabase.from("activity_events").insert({
    user_id: userId,
    actor_type: "user",
    subject_type: subjectType,
    subject_id: subjectId,
    action,
    changes,
  })
  if (error) throw new Error(`activity_events.insert failed: ${error.code ?? error.message}`)
}
