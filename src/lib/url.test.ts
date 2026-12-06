import { describe, expect, it } from "vitest"
import { isSharedJobHost, normalizeDomain, normalizeJobUrl, parseHttpUrl } from "./url"

describe("normalizeJobUrl", () => {
  it("drops scheme, www, fragment, trailing slash and tracking parameters", () => {
    const a = normalizeJobUrl("https://www.Example.com/jobs/42/?utm_source=x&gh_src=abc#apply")
    const b = normalizeJobUrl("http://example.com/jobs/42")
    expect(a?.key).toBe("example.com/jobs/42")
    expect(b?.key).toBe(a?.key)
    expect(a?.url).toBe("https://www.example.com/jobs/42")
  })

  it("keeps meaningful query parameters, sorted", () => {
    const a = normalizeJobUrl("https://boards.example.com/view?b=2&a=1&utm_medium=email")
    expect(a?.key).toBe("boards.example.com/view?a=1&b=2")
  })

  it("adds https when the scheme is missing", () => {
    expect(normalizeJobUrl("jobs.example.com/role")?.url).toBe("https://jobs.example.com/role")
  })

  it("rejects non-http schemes and junk", () => {
    expect(normalizeJobUrl("javascript:alert(1)")).toBeNull()
    expect(normalizeJobUrl("ftp://example.com/x")).toBeNull()
    expect(normalizeJobUrl("not a url")).toBeNull()
    expect(normalizeJobUrl("")).toBeNull()
  })

  it("treats the root path as empty", () => {
    expect(normalizeJobUrl("https://example.com/")?.key).toBe("example.com")
  })

  it("strips credentials", () => {
    expect(normalizeJobUrl("https://user:pw@example.com/a")?.url).toBe("https://example.com/a")
  })
})

describe("normalizeDomain", () => {
  it("reads websites and email domains", () => {
    expect(normalizeDomain("https://www.Northwind.example/about")).toBe("northwind.example")
    expect(normalizeDomain("grace@northwind.example")).toBe("northwind.example")
    expect(normalizeDomain("northwind.example")).toBe("northwind.example")
    expect(normalizeDomain("")).toBeNull()
    expect(normalizeDomain(null)).toBeNull()
  })
})

describe("helpers", () => {
  it("parseHttpUrl only accepts http(s) with a dotted host", () => {
    expect(parseHttpUrl("https://localhost:3000")?.hostname).toBe("localhost")
    expect(parseHttpUrl("https://intranet")).toBeNull()
  })

  it("isSharedJobHost recognises job boards and their subdomains", () => {
    expect(isSharedJobHost("boards.greenhouse.io")).toBe(true)
    expect(isSharedJobHost("linkedin.com")).toBe(true)
    expect(isSharedJobHost("northwind.example")).toBe(false)
  })
})
