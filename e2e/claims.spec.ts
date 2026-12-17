import { expect, test, type Page } from "@playwright/test"
import { resetAccount } from "./support"

test.beforeAll(async () => {
  await resetAccount()
})

type Json = Record<string, unknown>

async function call(origin: string, token: string, method: string, path: string, body?: Json, key?: string) {
  return fetch(`${origin}/api/v1${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      ...(key ? { "idempotency-key": key } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
}

async function createHelper(page: Page) {
  await page.goto("/settings")
  const section = page.locator("section", { has: page.getByRole("heading", { name: "Assistants" }) })
  await section.getByLabel("Name", { exact: true }).fill("Helper")
  for (const label of [
    "Move jobs between stages (never into Applied)",
    "Report applications for you to confirm",
    "Add and complete tasks",
    "Add and update contacts (never notes)",
    "See document names (never the files)",
  ]) {
    await section.getByRole("checkbox", { name: label }).check()
  }
  await section.getByRole("button", { name: "Create assistant" }).click()
  return { origin: new URL(page.url()).origin, token: (await section.locator("#assistant-token").innerText()).trim() }
}

const evidence = (summary: string) => ({
  kind: "confirmation_email",
  observed_at: new Date().toISOString(),
  source: "jobs@initech.example",
  summary,
})

test("an assistant files Applied claims and the user confirms them in a batch", async ({ page }) => {
  test.setTimeout(120_000)
  const { origin, token } = await createHelper(page)

  const titles = ["Claims Analyst", "Claims Engineer", "Claims Designer", "Claims Writer"]
  for (const [index, title] of titles.entries()) {
    const url = `https://initech.example/claims/${index}`
    const job = await call(origin, token, "POST", "/opportunities", { title, url, company: "Initech" }, `job-${index}`)
    expect(job.status).toBe(201)
    const claim = await call(
      origin,
      token,
      "POST",
      "/applications/claims",
      { url, applied_at: new Date(Date.now() - 86_400_000).toISOString(), evidence: evidence(`Thanks for applying to ${title}`) },
      `claim-${index}`,
    )
    expect(claim.status).toBe(201)
  }

  const refused = await call(origin, token, "POST", "/applications/claims", { url: "https://initech.example/claims/0", applied_at: new Date().toISOString(), evidence: { ...evidence("x"), kind: "screenshot" } }, "bad")
  expect(refused.status).toBe(400)

  // Today points at the pending claims.
  await page.goto("/today")
  await expect(page.getByRole("link", { name: `${titles.length} applied claims to confirm` })).toHaveAttribute("href", "/inbox#claims-heading")

  await page.goto("/inbox")
  const claims = page.locator("section", { has: page.getByRole("heading", { name: /Applied claims/ }) })
  await expect(claims.getByRole("heading", { name: /Applied claims/ })).toContainText("4")
  for (const box of await claims.getByRole("checkbox").all()) await expect(box).not.toBeChecked()

  // Reject one with the keyboard only.
  await claims.getByLabel(/Claims Writer/).focus()
  await page.keyboard.press("Space")
  await claims.getByRole("button", { name: "Reject selected" }).focus()
  await page.keyboard.press("Enter")
  await expect(page.getByRole("dialog", { name: "Reject 1 claim?" })).toBeVisible()
  await page.getByRole("dialog").getByRole("button", { name: "Reject" }).click()
  await expect(page.getByText("1 claim rejected")).toBeVisible()
  await expect(claims.getByRole("heading", { name: /Applied claims/ })).toContainText("3")

  // Confirm the rest in one batch.
  await claims.getByLabel("Select all claims").check()
  await claims.getByRole("button", { name: "Confirm selected" }).click()
  await expect(page.getByRole("dialog", { name: "Confirm 3 applications as Applied?" })).toBeVisible()
  await page.getByRole("dialog").getByRole("button", { name: "Confirm" }).click()
  await expect(page.getByText("3 applications marked Applied")).toBeVisible()
  await expect(page.getByRole("heading", { name: /Applied claims/ })).toHaveCount(0)

  const list = await call(origin, token, "GET", "/applications")
  const body = (await list.json()) as { applications: { title: string; stage_kind: string; claim_pending: boolean }[] }
  for (const title of ["Claims Analyst", "Claims Engineer", "Claims Designer"]) {
    expect(body.applications.find((job) => job.title === title)?.stage_kind).toBe("applied")
  }
  expect(body.applications.some((job) => job.title === "Claims Writer")).toBe(false)

  await page.goto("/pipeline")
  await expect(page.getByRole("link", { name: "Claims Analyst" })).toBeVisible()
})

test("an assistant cannot move a job into Applied, but keeps tasks and contacts current", async ({ page }) => {
  test.setTimeout(120_000)
  const { origin, token } = await createHelper(page)

  const job = await call(origin, token, "POST", "/opportunities", { title: "Moves Engineer", url: "https://initech.example/moves/1" }, "moves-job")
  const { id: opportunityId } = (await job.json()) as { id: string }
  await page.goto("/inbox")
  await page.getByRole("button", { name: "Move to Pipeline: Moves Engineer" }).click()
  await expect(page.getByText(/in your Pipeline/)).toBeVisible()

  const list = (await (await call(origin, token, "GET", "/applications")).json()) as {
    applications: { id: string; opportunity_id: string }[]
    stages: { id: string; kind: string }[]
  }
  const application = list.applications.find((row) => row.opportunity_id === opportunityId)!
  const applied = list.stages.find((stage) => stage.kind === "applied")!
  const interviewing = list.stages.find((stage) => stage.kind === "interviewing")!

  const blocked = await call(origin, token, "POST", `/applications/${application.id}/stage`, { stage_id: applied.id }, "move-applied")
  expect(blocked.status).toBe(409)
  expect(((await blocked.json()) as { error: string }).error).toBe("applied_needs_user")

  const moved = await call(origin, token, "POST", `/applications/${application.id}/stage`, { stage_id: interviewing.id }, "move-interview")
  expect(moved.status).toBe(200)

  const task = await call(origin, token, "POST", "/tasks", { title: "Send thank-you note", kind: "follow_up", application_id: application.id, due_at: new Date(Date.now() + 86_400_000).toISOString() }, "task-1")
  expect(task.status).toBe(201)
  const { id: taskId } = (await task.json()) as { id: string }
  expect((await call(origin, token, "POST", `/tasks/${taskId}/complete`, {}, "task-1-done")).status).toBe(200)

  const contact = await call(origin, token, "POST", "/contacts", { full_name: "Sam Recruiter", company: "Initech", email: "sam@initech.example" }, "contact-1")
  expect(contact.status).toBe(201)
  const { id: contactId } = (await contact.json()) as { id: string }
  expect((await call(origin, token, "PATCH", `/contacts/${contactId}`, { role: "Talent partner" }, "contact-1-role")).status).toBe(200)
  expect((await call(origin, token, "PATCH", `/contacts/${contactId}`, { notes_md: "x" }, "contact-1-notes")).status).toBe(400)

  const documents = await call(origin, token, "GET", "/documents")
  expect(documents.status).toBe(200)
  expect(Array.isArray(((await documents.json()) as { documents: unknown[] }).documents)).toBe(true)
})

test("MCP: lists every tool over HTTP, writes with an idempotency key, and llms.txt matches", async ({ page }) => {
  test.setTimeout(120_000)
  const { origin, token } = await createHelper(page)
  const rpc = async (id: number, method: string, params: Json = {}) => {
    const res = await fetch(`${origin}/api/mcp`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json", accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
    })
    expect(res.status).toBe(200)
    return (await res.json()) as { result: Json }
  }

  await rpc(1, "initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "e2e", version: "1" } })
  const tools = ((await rpc(2, "tools/list")).result.tools as { name: string }[]).map((tool) => tool.name).sort()
  expect(tools).toHaveLength(13)
  expect(tools).toEqual(expect.arrayContaining(["claim_applied", "move_application", "create_task", "complete_task", "create_contact", "update_contact", "list_documents"]))
  expect(tools).not.toContain("confirm_applied")

  const args = { title: "Prepare portfolio walkthrough", idempotency_key: "mcp-task-1" }
  const first = (await rpc(3, "tools/call", { name: "create_task", arguments: args })).result
  expect(first.isError ?? false).toBe(false)
  const again = (await rpc(4, "tools/call", { name: "create_task", arguments: args })).result
  // A replay returns the stored result: the same task id, no second task.
  expect(again.content).toEqual(first.content)

  const guide = await fetch(`${origin}/llms.txt`)
  expect(guide.status).toBe(200)
  const text = await guide.text()
  for (const name of tools) expect(text).toContain(`\`${name}\``)
})
