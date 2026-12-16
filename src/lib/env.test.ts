import { describe, expect, it } from "vitest"
import { publicSchema } from "./env-schema"

const base = {
  NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_0123456789abcdef",
}

describe("NEXT_PUBLIC_EMAIL_SIGNUP", () => {
  it("defaults to on, so local and self-hosted setups keep email sign-up", () => {
    expect(publicSchema.parse(base).NEXT_PUBLIC_EMAIL_SIGNUP).toBe("on")
  })
  it("accepts off", () => {
    expect(publicSchema.parse({ ...base, NEXT_PUBLIC_EMAIL_SIGNUP: "off" }).NEXT_PUBLIC_EMAIL_SIGNUP).toBe("off")
  })
  it("rejects anything else instead of guessing", () => {
    expect(publicSchema.safeParse({ ...base, NEXT_PUBLIC_EMAIL_SIGNUP: "false" }).success).toBe(false)
  })
})
