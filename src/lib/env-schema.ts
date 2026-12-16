import { z } from "zod"

/** Public env, safe for the browser. Validated once at module load. */
export const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(20),
  NEXT_PUBLIC_APP_URL: z.url().default("http://localhost:3000"),
  // "off" until the instance has custom SMTP (D-06): GitHub stays the only way to create an account.
  NEXT_PUBLIC_EMAIL_SIGNUP: z.enum(["on", "off"]).default("on"),
})
