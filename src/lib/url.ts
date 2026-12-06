/**
 * URL helpers for duplicate detection.
 *
 * `normalizeJobUrl` turns the many shapes of one job posting URL into a stable
 * key: lowercase host without `www.`, no scheme, no fragment, no tracking
 * parameters, sorted query, no trailing slash. Two URLs with the same key are
 * treated as the same opportunity (DB unique index on source_url_normalized).
 */

const TRACKING_PARAMS = new Set([
  "gclid",
  "gbraid",
  "wbraid",
  "fbclid",
  "msclkid",
  "mc_cid",
  "mc_eid",
  "igshid",
  "ref",
  "ref_src",
  "refid",
  "referer",
  "referrer",
  "source",
  "src",
  "trk",
  "trkinfo",
  "trackingid",
  "lipi",
  "originalsubdomain",
  "lever-source",
  "lever-origin",
  "gh_src",
  "gh_jid_src",
  "share_id",
  "si",
])

const isTrackingParam = (name: string) => {
  const key = name.toLowerCase()
  return key.startsWith("utm_") || TRACKING_PARAMS.has(key)
}

/** Parses http(s) URLs only; adds https:// when the scheme is missing. */
export function parseHttpUrl(input: string): URL | null {
  const raw = input.trim()
  if (!raw) return null
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`
  let url: URL
  try {
    url = new URL(withScheme)
  } catch {
    return null
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null
  if (!url.hostname.includes(".") && url.hostname !== "localhost") return null
  return url
}

export type NormalizedUrl = {
  /** Cleaned URL to store and open (tracking parameters removed). */
  url: string
  /** Duplicate-detection key: host/path?query, lowercase host, no scheme. */
  key: string
  /** Host without www., for company domain guesses. */
  host: string
}

export function normalizeJobUrl(input: string): NormalizedUrl | null {
  const url = parseHttpUrl(input)
  if (!url) return null

  url.hash = ""
  url.username = ""
  url.password = ""
  const host = url.hostname.toLowerCase().replace(/^www\./, "")

  const kept = [...url.searchParams.entries()]
    .filter(([name]) => !isTrackingParam(name))
    .sort(([a, av], [b, bv]) => (a === b ? av.localeCompare(bv) : a.localeCompare(b)))
  url.search = ""
  for (const [name, value] of kept) url.searchParams.append(name, value)

  let path = url.pathname.replace(/\/{2,}/g, "/")
  if (path.length > 1) path = path.replace(/\/+$/, "")
  if (path === "/") path = ""
  const query = url.search

  const port = url.port ? `:${url.port}` : ""
  return {
    url: `${url.protocol}//${url.hostname.toLowerCase()}${port}${path || "/"}${query}`,
    key: `${host}${port}${path}${query}`,
    host,
  }
}

/** Normalized company domain from a website or email domain, or null. */
export function normalizeDomain(input: string | null | undefined): string | null {
  if (!input) return null
  const trimmed = input.trim().toLowerCase()
  if (!trimmed) return null
  const url = parseHttpUrl(trimmed.includes("@") ? trimmed.split("@").pop()! : trimmed)
  if (!url) return null
  return url.hostname.replace(/^www\./, "") || null
}

/** Job boards and ATS hosts whose domain says nothing about the employer. */
const SHARED_JOB_HOSTS = [
  "linkedin.com",
  "indeed.com",
  "glassdoor.com",
  "greenhouse.io",
  "lever.co",
  "workable.com",
  "ashbyhq.com",
  "smartrecruiters.com",
  "myworkdayjobs.com",
  "gupy.io",
  "remotive.com",
  "weworkremotely.com",
  "wellfound.com",
  "angel.co",
  "ycombinator.com",
]

export function isSharedJobHost(host: string): boolean {
  return SHARED_JOB_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))
}
