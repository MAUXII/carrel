import { NextResponse } from "next/server"
import { z } from "zod"
import { env } from "@/lib/env"
import { getSessionUser } from "@/lib/supabase/server"
import { interviewIcs } from "@/server/services/interviews"

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser()
  if (!user) return NextResponse.redirect(new URL("/sign-in", request.url))
  const { id } = await context.params
  if (!z.uuid().safeParse(id).success) return new NextResponse("Not found", { status: 404 })
  const host = new URL(env.NEXT_PUBLIC_APP_URL).host
  const body = await interviewIcs(id, host)
  if (!body) return new NextResponse("Not found", { status: 404 })
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": "attachment; filename=\"interview.ics\"",
      "Cache-Control": "private, no-store",
    },
  })
}
