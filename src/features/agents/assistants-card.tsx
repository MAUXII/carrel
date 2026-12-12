"use client"

import * as React from "react"
import { useFormStatus } from "react-dom"
import { Button } from "@/components/ui/button"
import { Card, CardDescription, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { LIVE_SCOPES, SCOPE_LABEL } from "@/lib/agent"
import { createAssistant, revokeAssistant, type AssistantState } from "./actions"

type AgentGrant = {
  id: string
  name: string
  token_prefix: string
  revoked_at: string | null
}
type AgentActivity = { id: string; action: string; changes: Record<string, unknown> }

export function AssistantsCard({
  appUrl,
  grants,
  activity,
}: {
  appUrl: string
  grants: AgentGrant[]
  activity: AgentActivity[]
}) {
  const [state, action] = React.useActionState<AssistantState, FormData>(createAssistant, {})
  const origin = appUrl.replace(/\/$/, "")
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <CardTitle>Connection</CardTitle>
        <CardDescription>
          A token lets your own assistant add jobs to the Inbox and see jobs already in your Pipeline.
          You approve or dismiss each new one. The token is shown once. Jobs never jump straight to Applied.
        </CardDescription>
      </div>
      <p className="text-sm text-[var(--text-secondary-alpha)]">
        REST <code className="break-all">{origin}/api/v1/opportunities</code>
        {" · "}
        MCP <code className="break-all">{origin}/api/mcp</code>
        {" · "}
        <a href="/schemas/opportunity-submission.json" className="text-[var(--link)] underline underline-offset-4">JSON schema</a>
      </p>
      <form action={action} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Name
          <Input name="name" required maxLength={80} placeholder="Scout" autoComplete="off" />
        </label>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm">Permissions</legend>
          {LIVE_SCOPES.map((scope) => (
            <label key={scope} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="scope"
                value={scope}
                defaultChecked={scope === "opportunities:write" || scope === "opportunities:read" || scope === "applications:read"}
                className="size-4"
              />
              {SCOPE_LABEL[scope]}
            </label>
          ))}
        </fieldset>
        <CreateButton />
      </form>
      {state.message ? <p role="alert" className="text-sm text-[var(--error-text)]">{state.message}</p> : null}
      {state.token ? <TokenOnce token={state.token} /> : null}
      {grants.length ? (
        <ul className="flex flex-col gap-2" aria-label="Assistants">
          {grants.map((grant) => (
            <li key={grant.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>
                {grant.name} <span className="text-[var(--text-muted)]">{grant.token_prefix}…</span>
                {grant.revoked_at ? <span className="text-[var(--text-muted)]"> · Revoked</span> : null}
              </span>
              {grant.revoked_at ? null : (
                <form action={revokeAssistant}>
                  <input type="hidden" name="id" value={grant.id} />
                  <button type="submit" className="text-[var(--link)] underline underline-offset-4">Revoke</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-[var(--text-muted)]">No assistant yet.</p>
      )}
      {activity.length ? (
        <div className="flex flex-col gap-1">
          <h3 className="text-sm font-medium">Recent assistant activity</h3>
          <ul className="flex flex-col gap-1 text-sm text-[var(--text-secondary-alpha)]">
            {activity.map((event) => (
              <li key={event.id}>
                {event.action === "opportunity.created" ? "Added a job" : event.action}
                {typeof event.changes.grant === "string" ? ` · ${event.changes.grant}` : ""}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Card>
  )
}

function TokenOnce({ token }: { token: string }) {
  const [copied, setCopied] = React.useState(false)
  return (
    <div className="flex flex-col gap-2 text-sm">
      <p>Copy this token now. It will not be shown again.</p>
      <code id="assistant-token" className="block break-all rounded-[var(--r)] bg-[var(--opacity-4)] px-2 py-1">{token}</code>
      <Button
        type="button"
        variant="light"
        size="sm"
        className="self-start"
        onClick={async () => {
          await navigator.clipboard.writeText(token)
          setCopied(true)
        }}
      >
        {copied ? "Copied" : "Copy token"}
      </Button>
    </div>
  )
}

function CreateButton() {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" variant="light" className="self-start" disabled={pending}>
      {pending ? "Working…" : "Create assistant"}
    </Button>
  )
}
