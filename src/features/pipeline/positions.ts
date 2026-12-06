import type { BoardCard, Stage } from "@/server/services/pipeline"

export type Columns = Record<string, BoardCard[]>

export function toColumns(stages: Stage[], cards: BoardCard[]): Columns {
  const cols: Columns = Object.fromEntries(stages.map((s) => [s.id, []]))
  for (const c of [...cards].sort((a, b) => a.position - b.position)) cols[c.stage_id]?.push(c)
  return cols
}

/**
 * Fractional ranking: the position that puts `movingId` at `index` in `list`
 * (the list may or may not contain the moving card already).
 */
export function positionAt(list: { id: string; position: number }[], index: number, movingId: string) {
  const others = list.filter((c) => c.id !== movingId)
  const prev = others[index - 1]?.position
  const next = others[index]?.position
  if (prev != null && next != null) return (prev + next) / 2
  if (prev != null) return prev + 1024
  if (next != null) return next - 1024
  return 1024
}
