"use server"

import { z } from "zod"
import { getSessionUser } from "@/lib/supabase/server"
import { searchWorkspace, type SearchHit } from "@/server/services/directory"

const querySchema = z.string().trim().max(200)

export async function search(q: string): Promise<SearchHit[]> {
  const user = await getSessionUser()
  if (!user) return []
  const parsed = querySchema.safeParse(q)
  if (!parsed.success || parsed.data.length < 2) return []
  return searchWorkspace(parsed.data)
}
