import { publicSchema } from "./env-schema"

// Next inlines NEXT_PUBLIC_* only when accessed by full name.
export const env = publicSchema.parse({
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  NEXT_PUBLIC_EMAIL_SIGNUP: process.env.NEXT_PUBLIC_EMAIL_SIGNUP,
})

export const emailSignUpOpen = env.NEXT_PUBLIC_EMAIL_SIGNUP === "on"
