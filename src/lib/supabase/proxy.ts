import { NextResponse, type NextRequest } from "next/server"
import { createServerClient } from "@supabase/ssr"
import { env } from "@/lib/env"

// `/cal` is the secret ICS feed. The slash keeps `/calendar` (the signed-in page) private.
const PUBLIC_PREFIXES = ["/sign-in", "/sign-up", "/forgot-password", "/check-email", "/account-deleted", "/auth", "/design", "/demo", "/cal", "/api/v1", "/api/mcp", "/schemas"]
const AUTH_PAGES = ["/sign-in", "/sign-up", "/forgot-password"]

/**
 * Refreshes the Supabase session cookie on every request and makes an optimistic redirect.
 * Real authorization happens in the data layer (RLS) and in each page via getSessionUser().
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request })

  const supabase = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        Object.entries(headers ?? {}).forEach(([key, value]) => response.headers.set(key, value))
      },
    },
  })

  // Do not run code between createServerClient and getClaims (session refresh happens here).
  const { data } = await supabase.auth.getClaims()
  const signedIn = Boolean(data?.claims?.sub)
  const path = request.nextUrl.pathname

  const isPublic = path === "/" || PUBLIC_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`))
  if (!signedIn && !isPublic) {
    const url = request.nextUrl.clone()
    url.pathname = "/sign-in"
    url.search = ""
    url.searchParams.set("next", path)
    return redirectWithCookies(url, response)
  }
  if (signedIn && (path === "/" || AUTH_PAGES.includes(path))) {
    const url = request.nextUrl.clone()
    url.pathname = "/today"
    url.search = ""
    return redirectWithCookies(url, response)
  }
  return response
}

function redirectWithCookies(url: URL, from: NextResponse) {
  const redirect = NextResponse.redirect(url)
  from.cookies.getAll().forEach((c) => redirect.cookies.set(c))
  return redirect
}
