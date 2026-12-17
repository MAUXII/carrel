import { describe, expect, it } from "vitest"
import { appliedClaim, contactUpdate, taskCreate } from "./schema"

const evidence = {
  kind: "confirmation_email",
  observed_at: "2026-12-17T09:12:00Z",
  source: "jobs@initech.example",
  summary: "Thanks for applying to Backend Engineer",
}

describe("assistant write schemas", () => {
  it("accepts a claim with evidence and a link", () => {
    const result = appliedClaim.safeParse({ url: "https://initech.example/jobs/1", applied_at: "2026-12-16T10:00:00Z", evidence })
    expect(result.success).toBe(true)
  })

  it("refuses an unknown evidence kind", () => {
    const result = appliedClaim.safeParse({ url: "https://x.example/1", applied_at: "2026-12-16T10:00:00Z", evidence: { ...evidence, kind: "screenshot" } })
    expect(result.success).toBe(false)
  })

  it("refuses a summary over 500 characters", () => {
    const result = appliedClaim.safeParse({ url: "https://x.example/1", applied_at: "2026-12-16T10:00:00Z", evidence: { ...evidence, summary: "a".repeat(501) } })
    expect(result.success).toBe(false)
  })

  it("refuses an application date in the future", () => {
    const future = new Date(Date.now() + 86_400_000).toISOString()
    expect(appliedClaim.safeParse({ url: "https://x.example/1", applied_at: future, evidence }).success).toBe(false)
  })

  it("needs exactly one of opportunity_id and url", () => {
    expect(appliedClaim.safeParse({ applied_at: "2026-12-16T10:00:00Z", evidence }).success).toBe(false)
    expect(
      appliedClaim.safeParse({
        opportunity_id: "0b8a2a6e-1f7c-4c3e-9c55-0d1f0f6a8a11",
        url: "https://x.example/1",
        applied_at: "2026-12-16T10:00:00Z",
        evidence,
      }).success,
    ).toBe(false)
  })

  it("refuses an all-day task without a date", () => {
    expect(taskCreate.safeParse({ title: "Prep", all_day: true }).success).toBe(false)
  })

  it("refuses a contact update with no field, or with notes", () => {
    const id = "0b8a2a6e-1f7c-4c3e-9c55-0d1f0f6a8a11"
    expect(contactUpdate.safeParse({ contact_id: id }).success).toBe(false)
    expect(contactUpdate.safeParse({ contact_id: id, notes_md: "x" }).success).toBe(false)
    expect(contactUpdate.safeParse({ contact_id: id, role: null }).success).toBe(true)
  })
})
