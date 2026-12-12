"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { isAgentScope, LIVE_SCOPES, type AgentScope } from "@/lib/agent"
import { getSessionUser } from "@/lib/supabase/server"
import { createAgentGrant, revokeAgentGrant } from "@/server/services/agents"

export type AssistantState = { token?: string; message?: string }

export async function createAssistant(_prev: AssistantState, formData: FormData): Promise<AssistantState> {
  const user = await getSessionUser()
  if (!user) return { message: "Your session ended. Sign in again." }
  const name = String(formData.get("name") ?? "").trim()
  if (name.length < 1 || name.length > 80) return { message: "Name the assistant in 80 characters or fewer." }
  const scopes = formData.getAll("scope").filter((value): value is AgentScope => typeof value === "string" && isAgentScope(value))
  const live = new Set<string>(LIVE_SCOPES)
  if (!scopes.length || !scopes.some((scope) => live.has(scope))) return { message: "Choose a permission." }
  try {
    const token = await createAgentGrant(user.id, name, scopes)
    revalidatePath("/settings")
    return { token }
  } catch {
    return { message: "Could not create the assistant. Try again." }
  }
}

export async function revokeAssistant(formData: FormData) {
  const user = await getSessionUser()
  if (!user) return
  const id = String(formData.get("id") ?? "")
  if (!z.uuid().safeParse(id).success) return
  await revokeAgentGrant(id)
  revalidatePath("/settings")
}
