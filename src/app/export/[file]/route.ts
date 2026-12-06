import { NextResponse, type NextRequest } from "next/server"
import { getSessionUser } from "@/lib/supabase/server"
import { buildCsvExport, buildJsonExport, CSV_ENTITIES, type CsvEntity } from "@/features/export/format"
import { getExportData } from "@/server/services/export"

/**
 * Downloads: /export/carrel.json (full, re-importable) and /export/<entity>.csv.
 * RLS scopes every read to the signed-in user.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ file: string }> }) {
  const user = await getSessionUser()
  if (!user) return new NextResponse("Sign in to export your data.", { status: 401 })

  const { file } = await params
  const now = new Date()
  const stamp = now.toISOString().slice(0, 10)
  const headers = (type: string, name: string) => ({
    "Content-Type": type,
    "Content-Disposition": `attachment; filename="${name}"`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  })

  if (file === "carrel.json") {
    const body = JSON.stringify(buildJsonExport(await getExportData(), now), null, 2)
    return new NextResponse(body, { headers: headers("application/json; charset=utf-8", `carrel-export-${stamp}.json`) })
  }

  const entity = file.endsWith(".csv") ? file.slice(0, -4) : ""
  if (!(CSV_ENTITIES as readonly string[]).includes(entity)) return new NextResponse("Not found", { status: 404 })
  const body = buildCsvExport(entity as CsvEntity, await getExportData())
  return new NextResponse(body, { headers: headers("text/csv; charset=utf-8", `carrel-${entity}-${stamp}.csv`) })
}
