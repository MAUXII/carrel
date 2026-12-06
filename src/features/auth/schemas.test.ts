import { describe, expect, it } from "vitest"
import { resetSchema, safeNext, signUpSchema } from "./schemas"

describe("safeNext", () => {
  it("keeps same-origin relative paths", () => {
    expect(safeNext("/today")).toBe("/today")
    expect(safeNext("/settings?tab=profile")).toBe("/settings?tab=profile")
  })
  it("rejects open redirects", () => {
    expect(safeNext("//evil.example")).toBe("/today")
    expect(safeNext("/" + String.fromCharCode(92) + "evil.example")).toBe("/today")
    expect(safeNext("https://evil.example")).toBe("/today")
    expect(safeNext("javascript:alert(1)")).toBe("/today")
    expect(safeNext(undefined)).toBe("/today")
    expect(safeNext(["/today"])).toBe("/today")
  })
})

describe("auth schemas", () => {
  it("normalizes email", () => {
    expect(signUpSchema.parse({ email: "  Ada@Example.COM ", password: "12345678" }).email).toBe("ada@example.com")
  })
  it("enforces password length", () => {
    expect(signUpSchema.safeParse({ email: "a@b.co", password: "short" }).success).toBe(false)
  })
  it("requires matching passwords on reset", () => {
    const r = resetSchema.safeParse({ password: "longenough", confirm: "different1" })
    expect(r.success).toBe(false)
    expect(r.error?.issues[0].path).toEqual(["confirm"])
  })
})
