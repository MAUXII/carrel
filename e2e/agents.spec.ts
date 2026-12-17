import { expect, test } from "@playwright/test"
import { Client } from "@modelcontextprotocol/sdk/client/index.js"
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js"
import { resetAccount } from "./support"

test.beforeAll(async () => {
  await resetAccount()
})

test("J4: an assistant token submits to the Inbox, and the user approves it", async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto("/settings")
  const origin = new URL(page.url()).origin
  const section = page.locator("section", { has: page.getByRole("heading", { name: "Assistants" }) })

  await section.getByLabel("Name", { exact: true }).fill("Scout")
  await section.getByRole("checkbox", { name: "Read your calendar" }).check()
  await section.getByRole("checkbox", { name: "Read your contacts" }).check()
  await section.getByRole("button", { name: "Create assistant" }).click()
  const scout = (await section.locator("#assistant-token").innerText()).trim()

  const created = await postJob(origin, scout, "e2e-job-1", { title: "Researcher", company: "Initech", url: "https://initech.example/jobs/7" })
  expect(created.status).toBe(201)
  const createdBody = await created.json()
  expect(createdBody.result).toBe("created")

  const replay = await postJob(origin, scout, "e2e-job-1", { title: "Researcher", company: "Initech", url: "https://initech.example/jobs/7" })
  expect(replay.status).toBe(201)
  expect(replay.headers.get("idempotent-replayed")).toBe("true")
  expect((await replay.json()).id).toBe(createdBody.id)

  const inbox = await fetch(`${origin}/api/v1/opportunities`, { headers: { authorization: `Bearer ${scout}` } })
  expect(inbox.status).toBe(200)
  const listed = (await inbox.json()) as { opportunities: { title: string }[] }
  expect(listed.opportunities.map((job) => job.title)).toContain("Researcher")

  const conflict = await postJob(origin, scout, "e2e-job-1", { title: "Different job" })
  expect(conflict.status).toBe(409)

  await page.goto("/inbox")
  const row = page.getByRole("listitem").filter({ hasText: "Researcher" })
  await expect(row.getByText("From Scout")).toBeVisible()
  await row.getByRole("button", { name: "Move to Pipeline: Researcher" }).click()
  await expect(page.getByText(/in your Pipeline/)).toBeVisible()
  await page.goto("/pipeline")
  await page.getByRole("link", { name: "Researcher" }).click()
  await expect(page.getByText("by Scout")).toBeVisible()

  const pipeline = await fetch(`${origin}/api/v1/applications`, { headers: { authorization: `Bearer ${scout}` } })
  expect(pipeline.status).toBe(200)
  const pipelineBody = (await pipeline.json()) as { applications: { title: string; stage: string }[] }
  expect(pipelineBody.applications.some((job) => job.title === "Researcher" && job.stage === "Interested")).toBe(true)

  const calendar = await fetch(`${origin}/api/v1/calendar`, { headers: { authorization: `Bearer ${scout}` } })
  expect(calendar.status).toBe(200)
  const calendarBody = (await calendar.json()) as { events: unknown[] }
  expect(Array.isArray(calendarBody.events)).toBe(true)

  const people = await fetch(`${origin}/api/v1/contacts`, { headers: { authorization: `Bearer ${scout}` } })
  expect(people.status).toBe(200)
  const peopleBody = (await people.json()) as { contacts: unknown[] }
  expect(Array.isArray(peopleBody.contacts)).toBe(true)

  const transport = new StreamableHTTPClientTransport(new URL(`${origin}/api/mcp`), {
    requestInit: { headers: { Authorization: `Bearer ${scout}` } },
  })
  const client = new Client({ name: "carrel-e2e", version: "0.0.0" })
  await client.connect(transport)
  const tool = await client.callTool({
    name: "submit_opportunity",
    arguments: { title: "MCP Researcher", company: "Initech", idempotency_key: "e2e-mcp-1" },
  })
  const toolText = textOf(tool)
  expect(toolText).toContain("created")
  const listedTool = await client.callTool({ name: "list_opportunities", arguments: {} })
  expect(textOf(listedTool)).toContain("MCP Researcher")
  const pipelineTool = await client.callTool({ name: "list_applications", arguments: {} })
  expect(textOf(pipelineTool)).toContain("Researcher")
  const calendarTool = await client.callTool({ name: "list_calendar", arguments: {} })
  expect(textOf(calendarTool)).toContain("\"events\"")
  const contactsTool = await client.callTool({ name: "list_contacts", arguments: {} })
  expect(textOf(contactsTool)).toContain("\"contacts\"")
  await client.close()

  await page.goto("/inbox")
  await expect(page.getByRole("listitem").filter({ hasText: "MCP Researcher" }).getByText("From Scout")).toBeVisible()

  await page.goto("/settings")
  await section.getByLabel("Name", { exact: true }).fill("Reader")
  await section.getByRole("checkbox", { name: "Add jobs to your Inbox" }).uncheck()
  await section.getByRole("checkbox", { name: "Read your Inbox" }).uncheck()
  await section.getByRole("checkbox", { name: "Read your Pipeline" }).uncheck()
  await section.getByRole("checkbox", { name: "Read your calendar" }).uncheck()
  await section.getByRole("checkbox", { name: "Read your contacts" }).uncheck()
  await section.getByRole("checkbox", { name: "Read your profile" }).check()
  await section.getByRole("button", { name: "Create assistant" }).click()
  await expect(section.locator("#assistant-token")).not.toHaveText(scout)
  const reader = (await section.locator("#assistant-token").innerText()).trim()

  expect((await postJob(origin, reader, "e2e-reader", { title: "Should fail" })).status).toBe(403)
  expect((await fetch(`${origin}/api/v1/opportunities`, { headers: { authorization: `Bearer ${reader}` } })).status).toBe(403)
  expect((await fetch(`${origin}/api/v1/applications`, { headers: { authorization: `Bearer ${reader}` } })).status).toBe(403)
  expect((await fetch(`${origin}/api/v1/calendar`, { headers: { authorization: `Bearer ${reader}` } })).status).toBe(403)
  expect((await fetch(`${origin}/api/v1/contacts`, { headers: { authorization: `Bearer ${reader}` } })).status).toBe(403)
  const profile = await fetch(`${origin}/api/v1/profile`, { headers: { authorization: `Bearer ${reader}` } })
  expect(profile.status).toBe(200)
  expect((await profile.json()).timezone).toBeTruthy()
  expect((await fetch(`${origin}/api/v1/profile`, { headers: { authorization: `Bearer ${scout}` } })).status).toBe(403)

  const denied = new Client({ name: "carrel-e2e", version: "0.0.0" })
  const deniedTransport = new StreamableHTTPClientTransport(new URL(`${origin}/api/mcp`), {
    requestInit: { headers: { Authorization: `Bearer ${reader}` } },
  })
  await denied.connect(deniedTransport)
  const deniedTool = await denied.callTool({
    name: "submit_opportunity",
    arguments: { title: "Still no", idempotency_key: "e2e-mcp-denied" },
  })
  expect(textOf(deniedTool)).toBe("forbidden")
  await denied.close()

  const scoutRow = section.getByRole("list", { name: "Assistants" }).getByRole("listitem").filter({ hasText: "Scout" })
  await scoutRow.getByRole("button", { name: "Revoke" }).click()
  await expect(scoutRow).toContainText("Revoked")
  expect((await postJob(origin, scout, "e2e-after", { title: "After revoke" })).status).toBe(401)

  let limited = false
  for (let i = 0; i < 121 && !limited; i++) {
    const res = await fetch(`${origin}/api/v1/profile`, { headers: { authorization: `Bearer ${reader}` } })
    if (res.status === 429) {
      expect(res.headers.get("retry-after")).toBeTruthy()
      limited = true
    }
  }
  expect(limited).toBe(true)
})

function postJob(origin: string, token: string, key: string, body: Record<string, string>) {
  return fetch(`${origin}/api/v1/opportunities`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      "idempotency-key": key,
    },
    body: JSON.stringify(body),
    redirect: "manual",
  })
}

function textOf(result: unknown) {
  if (!result || typeof result !== "object" || !("content" in result)) return ""
  const content = (result as { content?: unknown }).content
  if (!Array.isArray(content) || !content.length) return ""
  const first = content[0] as { text?: string }
  return first.text ?? ""
}
