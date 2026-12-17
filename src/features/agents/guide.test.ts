import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { llmsTxt, MCP_INSTRUCTIONS, MCP_TOOLS } from "./guide"

const route = readFileSync(join(process.cwd(), "src/app/api/mcp/route.ts"), "utf8")
const registered = [...route.matchAll(/registerTool\(\s*"([a-z_]+)"/g)].map((m) => m[1]).sort()
const documented = Object.keys(MCP_TOOLS).sort()

describe("assistant guide", () => {
  it("documents exactly the tools the MCP route registers", () => {
    expect(registered.length).toBeGreaterThan(0)
    expect(documented).toEqual(registered)
  })

  it("names every tool in the MCP instructions", () => {
    for (const name of documented) expect(MCP_INSTRUCTIONS).toContain(`\`${name}\``)
  })

  it("is what the MCP server sends", () => {
    expect(route).toContain("{ instructions: MCP_INSTRUCTIONS }")
  })

  it("never offers a write that marks a job Applied", () => {
    expect(documented).not.toContain("confirm_applied")
    expect(MCP_INSTRUCTIONS).toContain("Nothing you do marks a job as Applied")
  })

  it("builds llms.txt from the same text, with absolute links", () => {
    const body = llmsTxt("https://carrel.example")
    expect(body.startsWith("# Carrel\n")).toBe(true)
    expect(body).toContain(MCP_INSTRUCTIONS)
    expect(body).toContain("https://carrel.example/api/mcp")
  })
})
