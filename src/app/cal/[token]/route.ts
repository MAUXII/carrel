import { createHash } from "node:crypto"
import { NextResponse } from "next/server"
import { env } from "@/lib/env"
import { feedToIcs, type FeedEvent } from "@/lib/ics"
import { createClient } from "@/lib/supabase/server"

/**
 * Private calendar subscription. The token is a secret: this handler never logs it.
 * An unknown or revoked token is a 404, the same answer a stranger and a former subscriber get.
 */
export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  const { token: raw } = await context.params
  const token = raw.endsWith(".ics") ? raw.slice(0, -4) : raw
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return new NextResponse("Not found", { status: 404 })

  const hash = createHash("sha256").update(token).digest("hex")
  const supabase = await createClient()
  const { data, error } = await supabase.rpc("calendar_feed", { p_token_hash: hash })
  if (error) return new NextResponse("Calendar unavailable", { status: 503 })
  if (!data || typeof data !== "object") return new NextResponse("Not found", { status: 404 })

  const payload = data as { timezone?: string; events?: FeedEvent[] }
  if (!payload.timezone || !Array.isArray(payload.events)) return new NextResponse("Not found", { status: 404 })

  const host = new URL(env.NEXT_PUBLIC_APP_URL).host
  const body = feedToIcs({ timezone: payload.timezone, events: payload.events }, host)
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": "inline; filename=\"carrel.ics\"",
      "Cache-Control": "private, no-store",
    },
  })
}
