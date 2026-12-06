"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"
import { getSessionUser } from "@/lib/supabase/server"
import { companySchema, contactSchema, deleteCompany, deleteContact, saveCompany, saveContact } from "@/server/services/directory"

/** `values` echoes what was typed: React resets the form after every action. */
export type FormState = { ok?: boolean; message?: string; fieldErrors?: Record<string, string>; values?: Record<string, string> }

const SESSION_ENDED = "Your session ended. Sign in again."
const optionalId = z.union([z.uuid(), z.literal("")]).transform((v) => v || null)

function fieldErrors(error: z.ZodError) {
  const out: Record<string, string> = {}
  for (const i of error.issues) out[String(i.path[0])] ??= i.message
  return out
}

const read = (fd: FormData, keys: string[]) => Object.fromEntries(keys.map((k) => [k, String(fd.get(k) ?? "")]))

export async function submitCompany(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await getSessionUser()
  if (!user) return { message: SESSION_ENDED }
  const id = optionalId.safeParse(fd.get("id") ?? "")
  const values = read(fd, ["name", "website", "location", "industry", "size", "notes_md"])
  const parsed = companySchema.safeParse(values)
  if (!id.success) return { message: "The form was malformed." }
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values }
  let savedId: string
  try {
    savedId = await saveCompany(user.id, id.data, parsed.data)
  } catch {
    return { message: "Could not save the company. Try again.", values }
  }
  revalidatePath("/companies")
  revalidatePath(`/companies/${savedId}`)
  if (!id.data) redirect(`/companies/${savedId}`)
  return { ok: true }
}

export async function removeCompany(id: string) {
  const user = await getSessionUser()
  if (!user) throw new Error(SESSION_ENDED)
  await deleteCompany(user.id, z.uuid().parse(id))
  revalidatePath("/companies")
  revalidatePath("/contacts")
  revalidatePath("/pipeline")
  redirect("/companies")
}

export async function submitContact(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await getSessionUser()
  if (!user) return { message: SESSION_ENDED }
  const id = optionalId.safeParse(fd.get("id") ?? "")
  const values = read(fd, ["full_name", "company_id", "role", "email", "phone", "linkedin_url", "relationship", "notes_md"])
  const parsed = contactSchema.safeParse(values)
  if (!id.success) return { message: "The form was malformed." }
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values }
  let savedId: string
  try {
    savedId = await saveContact(user.id, id.data, parsed.data)
  } catch {
    return { message: "Could not save the contact. Try again.", values }
  }
  revalidatePath("/contacts")
  revalidatePath(`/contacts/${savedId}`)
  if (!id.data) redirect(`/contacts/${savedId}`)
  return { ok: true }
}

export async function removeContact(id: string) {
  const user = await getSessionUser()
  if (!user) throw new Error(SESSION_ENDED)
  await deleteContact(user.id, z.uuid().parse(id))
  revalidatePath("/contacts")
  revalidatePath("/companies")
  redirect("/contacts")
}
