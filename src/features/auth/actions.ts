"use server"

import { redirect } from "next/navigation"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { emailSignUpOpen, env } from "@/lib/env"
import { forgotSchema, resetSchema, safeNext, signInSchema, signUpSchema, type FormState } from "./schemas"

function fieldErrors(error: z.ZodError): FormState["fieldErrors"] {
  const out: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form")
    out[key] ??= issue.message
  }
  return out
}

function authMessage(code: string | undefined, fallback: string) {
  switch (code) {
    case "invalid_credentials":
      return "Email or password is incorrect."
    case "email_not_confirmed":
      return "Confirm your email first. Check your inbox for the link."
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Too many attempts. Wait a few minutes and try again."
    case "weak_password":
      return "Choose a stronger password."
    case "same_password":
      return "Choose a password different from the current one."
    default:
      return fallback
  }
}

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = { email: String(formData.get("email") ?? ""), password: String(formData.get("password") ?? "") }
  const parsed = signInSchema.safeParse(raw)
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values: { email: raw.email } }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword(parsed.data)
  if (error) return { message: authMessage(error.code, "Could not sign in. Try again."), values: { email: raw.email } }

  redirect(safeNext(formData.get("next")))
}

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!emailSignUpOpen) return { message: "Email sign-up is closed on this instance. Continue with GitHub." }
  const raw = { email: String(formData.get("email") ?? ""), password: String(formData.get("password") ?? "") }
  const parsed = signUpSchema.safeParse(raw)
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values: { email: raw.email } }

  const supabase = await createClient()
  const { error } = await supabase.auth.signUp({
    ...parsed.data,
    options: { emailRedirectTo: `${env.NEXT_PUBLIC_APP_URL}/auth/callback?next=/today` },
  })
  if (error) return { message: authMessage(error.code, "Could not create the account. Try again."), values: { email: raw.email } }

  // Same response whether or not the email already exists (no account enumeration).
  redirect(`/check-email?reason=verify`)
}

export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = { email: String(formData.get("email") ?? "") }
  const parsed = forgotSchema.safeParse(raw)
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values: raw }

  const supabase = await createClient()
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${env.NEXT_PUBLIC_APP_URL}/auth/callback?next=/reset-password`,
  })
  if (error && (error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit")) {
    return { message: authMessage(error.code, ""), values: raw }
  }
  redirect(`/check-email?reason=reset`)
}

export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = { password: String(formData.get("password") ?? ""), confirm: String(formData.get("confirm") ?? "") }
  const parsed = resetSchema.safeParse(raw)
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) }

  const supabase = await createClient()
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password })
  if (error) {
    if (error.code === "session_not_found" || error.status === 401) {
      return { message: "This reset link expired. Request a new one." }
    }
    return { message: authMessage(error.code, "Could not update the password. Try again.") }
  }
  redirect("/today?password=updated")
}

export async function signInWithGitHub(formData: FormData) {
  const supabase = await createClient()
  const next = safeNext(formData.get("next"))
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "github",
    options: { redirectTo: `${env.NEXT_PUBLIC_APP_URL}/auth/callback?next=${encodeURIComponent(next)}` },
  })
  if (error || !data.url) redirect("/sign-in?error=github")
  redirect(data.url)
}
