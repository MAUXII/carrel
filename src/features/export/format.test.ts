import { describe, expect, it } from "vitest"
import { buildImportPreview, emptyExistingKeys, parseImportText, titleCompanyKey } from "@/features/import/format"
import { buildCsvExport, buildJsonExport, type ExportData } from "./format"

const data: ExportData = {
  companies: [
    {
      id: "c1",
      name: "Northwind",
      domain: "northwind.example",
      website: "https://northwind.example",
      location: null,
      size: null,
      industry: "Logistics",
      notes_md: null,
      created_at: "2026-12-01T00:00:00.000Z",
    },
  ],
  opportunities: [
    {
      id: "o1",
      title: "Backend Engineer",
      source: "manual",
      status: "converted",
      source_url: "https://northwind.example/jobs/1",
      company_id: "c1",
      location: "Remote",
      work_mode: "remote",
      salary_min: 100,
      salary_max: 200,
      salary_currency: "BRL",
      salary_period: "month",
      posted_at: null,
      deadline_at: "2026-12-21T02:59:59.000Z",
      created_at: "2026-12-01T00:00:00.000Z",
      snapshot_text: "Build things.",
    },
    {
      id: "o2",
      title: "=cmd|' /C calc'!A0",
      source: "import",
      status: "pending_review",
      source_url: null,
      company_id: null,
      location: null,
      work_mode: null,
      salary_min: null,
      salary_max: null,
      salary_currency: null,
      salary_period: null,
      posted_at: null,
      deadline_at: null,
      created_at: "2026-12-02T00:00:00.000Z",
      snapshot_text: null,
    },
  ],
  contacts: [
    {
      id: "p1",
      full_name: "Grace Hopper",
      company_id: "c1",
      role: "Recruiter",
      email: "grace@northwind.example",
      phone: null,
      linkedin_url: null,
      relationship: null,
      notes_md: null,
      last_contacted_at: null,
      created_at: "2026-12-01T00:00:00.000Z",
    },
  ],
  stages: [{ id: "s1", name: "Interested", position: 0, kind: "active" }],
  applications: [
    {
      id: "a1",
      opportunity_id: "o1",
      stage_id: "s1",
      applied_at: null,
      applied_confirmed_by: null,
      priority: 0,
      notes_md: null,
      archived_at: null,
      created_at: "2026-12-01T00:00:00.000Z",
    },
  ],
  tasks: [],
}

describe("buildJsonExport", () => {
  const json = JSON.stringify(buildJsonExport(data, new Date("2026-12-06T12:00:00Z")))

  it("re-imports into an empty workspace without losing fields", () => {
    const parsed = parseImportText(json)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const p = buildImportPreview(parsed.raw, emptyExistingKeys(), "America/Sao_Paulo")
    expect(p.opportunities.map((r) => r.status)).toEqual(["new", "new"])
    expect(p.opportunities[0].data).toMatchObject({
      title: "Backend Engineer",
      source_url: "https://northwind.example/jobs/1",
      company: { name: "Northwind", domain: "northwind.example" },
      work_mode: "remote",
      salary_min: 100,
      salary_max: 200,
      salary_currency: "BRL",
      salary_period: "month",
      deadline_at: "2026-12-21T02:59:59.000Z",
      snapshot_text: "Build things.",
    })
    expect(p.contacts[0].data).toMatchObject({ full_name: "Grace Hopper", email: "grace@northwind.example" })
    expect(p.companies[0].data).toMatchObject({ name: "Northwind", industry: "Logistics" })
  })

  it("re-imports into the same workspace as duplicates only", () => {
    const parsed = parseImportText(json)
    if (!parsed.ok) throw new Error(parsed.error)
    const existing = emptyExistingKeys()
    existing.urlKeys.add("northwind.example/jobs/1")
    existing.titleCompany.add(titleCompanyKey("=cmd|' /C calc'!A0", null))
    existing.contactEmails.add("grace@northwind.example")
    existing.companyNames.add("northwind")
    existing.companyDomains.add("northwind.example")
    const p = buildImportPreview(parsed.raw, existing, "UTC")
    const included = [...p.companies, ...p.opportunities, ...p.contacts].filter((r) => r.include)
    expect(included).toEqual([])
  })
})

describe("buildCsvExport", () => {
  it("writes one row per record and neutralizes formulas", () => {
    const csv = buildCsvExport("opportunities", data)
    const lines = csv.slice(1).trimEnd().split("\r\n")
    expect(lines).toHaveLength(3)
    expect(lines[1]).toContain("Backend Engineer,Northwind,converted")
    expect(lines[2].startsWith("'=cmd")).toBe(true)
  })

  it("resolves application titles, companies and stages", () => {
    const csv = buildCsvExport("applications", data)
    expect(csv).toContain("Backend Engineer,Northwind,Interested")
  })
})
