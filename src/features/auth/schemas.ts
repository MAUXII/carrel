import { z } from "zod"

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address."))
export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(72, "Use at most 72 characters.")

export const signInSchema = z.object({ email: emailSchema, password: z.string().min(1, "Enter your password.") })
export const signUpSchema = z.object({ email: emailSchema, password: passwordSchema })
export const forgotSchema = z.object({ email: emailSchema })
export const resetSchema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match." })

/** Only same-origin relative paths are allowed as post-auth redirects. */
export function safeNext(value: unknown, fallback = "/today") {
  if (typeof value !== "string") return fallback
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback
  return value
}

export type FormState = {
  ok?: boolean
  message?: string
  fieldErrors?: Partial<Record<string, string>>
  values?: Record<string, string>
}
