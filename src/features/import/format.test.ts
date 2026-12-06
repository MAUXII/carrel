import { describe, expect, it } from "vitest"
import {
  buildImportPreview,
  countPreview,
  emptyExistingKeys,
  parseImportText,
  titleCompanyKey,
  toCommitPayload,
} from "./format"

const TZ = "America/Sao_Paulo"

function preview(json: unknown, existing = emptyExistingKeys()) {
  const parsed = parseImportText(JSON.stringify(json))
  if (!parsed.ok) throw new Error(parsed.error)
  return buildImportPreview(parsed.raw, existing, TZ)
}

describe("parseImportText", () => {
  it("accepts a bare array, an opportunities object and a full export", () => {
    expect(parseImportText(JSON.stringify([{ title: "A" }])).ok).toBe(true)
    expect(parseImportText(JSON.stringify({ opportunities: [{ title: "A" }] })).ok).toBe(true)
    expect(
      parseImportText(JSON.stringify({ format: "carrel", schema_version: 1, companies: [], opportunities: [{ title: "A" }], applications: [] })).ok,
    ).toBe(true)
  })

  it("rejects invalid JSON, empty files and other schema versions", () => {
    expect(parseImportText("{oops")).toEqual({ ok: false, error: "This is not valid JSON." })
    expect(parseImportText(JSON.stringify({ opportunities: [] })).ok).toBe(false)
    const v2 = parseImportText(JSON.stringify({ schema_version: 2, opportunities: [{ title: "A" }] }))
    expect(v2.ok).toBe(false)
  })

  it("rejects files over the item limit", () => {
    const many = Array.from({ length: 501 }, (_, i) => ({ title: `Role ${i}` }))
    expect(parseImportText(JSON.stringify(many)).ok).toBe(false)
  })
})

describe("buildImportPreview: opportunities", () => {
  it("normalizes links, companies, salary and date-only deadlines", () => {
    const p = preview([
      {
        title: " Backend Engineer ",
        url: "https://www.northwind.example/jobs/1?utm_source=x",
        company: { name: "Northwind", website: "https://northwind.example" },
        salary: { min: 100, max: 200, currency: "brl", period: "month" },
        deadline_at: "2026-12-20",
        description: "Build things.",
      },
    ])
    const row = p.opportunities[0]
    expect(row.status).toBe("new")
    expect(row.include).toBe(true)
    expect(row.data).toMatchObject({
      title: "Backend Engineer",
      source_url: "https://www.northwind.example/jobs/1",
      source_url_normalized: "northwind.example/jobs/1",
      company: { name: "Northwind", domain: "northwind.example" },
      salary_currency: "BRL",
      snapshot_text: "Build things.",
    })
    // End of the local day in São Paulo (UTC-3): 2026-12-21T02:59:59Z.
    expect(row.data?.deadline_at).toBe("2026-12-21T02:59:59.000Z")
  })

  it("flags exact link duplicates against saved data and inside the file", () => {
    const existing = emptyExistingKeys()
    existing.urlKeys.add("jobs.example/1")
    const p = preview(
      [
        { title: "Saved", url: "https://jobs.example/1/" },
        { title: "Twice", url: "https://jobs.example/2" },
        { title: "Twice again", url: "http://www.jobs.example/2#x" },
      ],
      existing,
    )
    expect(p.opportunities.map((r) => r.status)).toEqual(["duplicate", "new", "duplicate"])
    expect(p.opportunities.map((r) => r.include)).toEqual([false, true, false])
  })

  it("marks same title + company as a possible duplicate, excluded by default", () => {
    const existing = emptyExistingKeys()
    existing.titleCompany.add(titleCompanyKey("Data Analyst", "Quarry"))
    const p = preview([{ title: "data analyst", company: "quarry" }], existing)
    expect(p.opportunities[0].status).toBe("possible_duplicate")
    expect(p.opportunities[0].include).toBe(false)
  })

  it("reports invalid rows without blocking valid ones", () => {
    const p = preview([{ title: "" }, { title: "OK", url: "javascript:alert(1)" }, { title: "Fine" }])
    expect(p.opportunities.map((r) => r.status)).toEqual(["invalid", "invalid", "new"])
    expect(p.opportunities[0].errors[0]).toContain("Title is required")
    expect(p.opportunities[1].errors[0]).toContain("http(s)")
  })

  it("rejects an inverted salary range", () => {
    const p = preview([{ title: "X", salary: { min: 10, max: 5 } }])
    expect(p.opportunities[0].status).toBe("invalid")
  })
})

describe("buildImportPreview: contacts and companies", () => {
  it("dedupes contacts by email (case-insensitive), then by name + company", () => {
    const existing = emptyExistingKeys()
    existing.contactEmails.add("grace@northwind.example")
    const p = preview(
      {
        contacts: [
          { full_name: "Grace", email: "GRACE@northwind.example" },
          { full_name: "Quinn", company: "Quarry" },
          { full_name: "quinn", company: "quarry" },
          { full_name: "Bad", email: "nope" },
        ],
      },
      existing,
    )
    expect(p.contacts.map((r) => r.status)).toEqual(["duplicate", "new", "duplicate", "invalid"])
  })

  it("dedupes companies by domain or name", () => {
    const existing = emptyExistingKeys()
    existing.companyNames.add("northwind")
    const p = preview({
      companies: [
        { name: "Northwind" },
        { name: "Quarry", website: "https://www.quarry.example" },
        { name: "Quarry Inc", domain: "quarry.example" },
      ],
    })
    expect(p.companies[1].data?.domain).toBe("quarry.example")
    const withExisting = buildImportPreview(
      { companies: [{ name: "Northwind" }], opportunities: [], contacts: [] },
      existing,
      TZ,
    )
    expect(withExisting.companies[0].status).toBe("duplicate")
    expect(p.companies.map((r) => r.status)).toEqual(["new", "new", "duplicate"])
  })
})

describe("toCommitPayload and counts", () => {
  it("drops invalid rows and includes possible duplicates only when chosen", () => {
    const existing = emptyExistingKeys()
    existing.titleCompany.add(titleCompanyKey("Maybe", null))
    const p = preview([{ title: "New" }, { title: "Maybe" }, { title: "" }], existing)
    expect(countPreview(p)).toMatchObject({ new: 1, possible_duplicate: 1, invalid: 1, total: 3 })

    const without = toCommitPayload(p, new Set())
    expect(without.opportunities.map((o) => [o.title, o.include])).toEqual([
      ["New", true],
      ["Maybe", false],
    ])
    const withMaybe = toCommitPayload(p, new Set(["opportunity:1"]))
    expect(withMaybe.opportunities[1].include).toBe(true)
  })
})
