import { NextResponse } from "next/server"
import { z } from "zod"
import { getSessionUser } from "@/lib/supabase/server"
import { documentTarget } from "@/server/services/documents"

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser()
  if (!user) return NextResponse.redirect(new URL("/sign-in", _request.url))
  const { id } = await context.params
  if (!z.uuid().safeParse(id).success) return new NextResponse("Not found", { status: 404 })
  const target = await documentTarget(id)
  if (!target) return new NextResponse("Not found", { status: 404 })
  return NextResponse.redirect(target)
}
