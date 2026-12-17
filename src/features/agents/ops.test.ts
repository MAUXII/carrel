import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { AGENT_OPS, WRITE_OPS } from "./ops"

/** The last migration that defines agent_op_spec is what production runs. */
function latestSpec() {
  const dir = join(process.cwd(), "supabase/migrations")
  const file = readdirSync(dir)
    .filter((name) => name.endsWith(".sql"))
    .sort()
    .filter((name) => /function public\.agent_op_spec\(/.test(readFileSync(join(dir, name), "utf8")))
    .at(-1)
  if (!file) throw new Error("no migration defines agent_op_spec")
  const sql = readFileSync(join(dir, file), "utf8")
  const body = sql.slice(sql.indexOf("function public.agent_op_spec("))
  const rows = [...body.slice(0, body.indexOf("$$;")).matchAll(/\('([a-z_.]+)', '([a-z_:]+)', (true|false)\)/g)]
  return rows.map(([, op, scope, write]) => ({ op, scope, write: write === "true" }))
}

describe("assistant operations", () => {
  const spec = latestSpec()

  it("match public.agent_op_spec in the latest migration", () => {
    expect([...AGENT_OPS].sort()).toEqual(spec.map((row) => row.op).sort())
  })

  it("send an idempotency hash exactly for the database's write operations", () => {
    for (const row of spec) expect(WRITE_OPS.has(row.op as (typeof AGENT_OPS)[number])).toBe(row.write)
  })

  it("have a helper function for every operation", () => {
    const dir = join(process.cwd(), "supabase/migrations")
    const all = readdirSync(dir).map((name) => readFileSync(join(dir, name), "utf8")).join("\n")
    for (const op of AGENT_OPS) {
      expect(all).toContain(`function public.agent_op_${op.replace(".", "_")}(`)
    }
  })
})
