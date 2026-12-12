"use client"

import * as React from "react"
import { useFormStatus } from "react-dom"
import { Button } from "@/components/ui/button"
import { Card, CardDescription, CardTitle } from "@/components/ui/card"
import { createFeed, revokeCalendarFeed, updateFeedDetails, type FeedState } from "./actions"

export function FeedCard({
  appUrl,
  live,
}: {
  appUrl: string
  live: { include_details: boolean; created_at: string; last_fetched_at: string | null } | null
}) {
  const [state, action] = React.useActionState<FeedState, FormData>(createFeed, {})
  const feedUrl = state.token ? `${appUrl.replace(/\/$/, "")}/cal/${state.token}.ics` : null
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <CardTitle>Calendar feed</CardTitle>
        <CardDescription>
          The feed is read-only, and calendar apps decide how often they refresh. It is not instant.
          By default it shows the title and company. Turn on details to include the place and the meeting link.
          Google Calendar and Outlook on the web download the address from the internet, so a localhost or login-protected preview will not update there.
          Apple Calendar and the Outlook app on this computer can subscribe to it directly.
        </CardDescription>
      </div>
      {live ? (
        <p className="text-sm text-[var(--text-secondary-alpha)]">
          A feed is active{live.last_fetched_at ? `, last fetched ${new Date(live.last_fetched_at).toLocaleString("en")}` : ""}.
          {live.include_details ? " Details are included." : " Details are hidden."}
        </p>
      ) : (
        <p className="text-sm text-[var(--text-muted)]">No feed yet. Creating one shows the secret URL once.</p>
      )}
      <form action={action} className="flex flex-col gap-2">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="includeDetails" defaultChecked={live?.include_details ?? false} className="size-4" />
          Include location and meeting links
        </label>
        <Pending label={live ? "Rotate URL" : "Create feed"} />
      </form>
      {feedUrl ? <FeedUrl url={feedUrl} /> : null}
      {state.message ? <p role="alert" className="text-sm text-[var(--error-text)]">{state.message}</p> : null}
      {live ? (
        <div className="flex flex-wrap gap-3">
          <form action={updateFeedDetails}>
            <input type="hidden" name="includeDetails" value={live.include_details ? "" : "on"} />
            <button type="submit" className="text-sm text-[var(--link)] underline underline-offset-4">
              {live.include_details ? "Hide details" : "Include details"}
            </button>
          </form>
          <form action={revokeCalendarFeed}>
            <button type="submit" className="text-sm text-[var(--link)] underline underline-offset-4">Revoke feed</button>
          </form>
        </div>
      ) : null}
    </Card>
  )
}

function FeedUrl({ url }: { url: string }) {
  const [copied, setCopied] = React.useState(false)
  const webcal = url.replace(/^https?:\/\//, "webcal://")
  const hostname = new URL(url).hostname
  // Google's servers fetch the feed. Localhost is unreachable, and this preview's Vercel Authentication answers with a login page.
  const google = hostname === "localhost" || hostname.endsWith(".local") || hostname.endsWith(".vercel.app")
    ? null
    : `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`
  return (
    <div className="flex flex-col gap-2 text-sm">
      <p>Copy this URL now. It will not be shown again.</p>
      <code className="block break-all rounded-[var(--r)] bg-[var(--opacity-4)] px-2 py-1">{url}</code>
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          variant="light"
          size="sm"
          onClick={async () => {
            await navigator.clipboard.writeText(url)
            setCopied(true)
          }}
        >
          {copied ? "Copied" : "Copy feed URL"}
        </Button>
        <a href={webcal} className="self-center text-[var(--link)] underline underline-offset-4">Apple Calendar</a>
        {google ? (
          <a href={google} target="_blank" rel="noopener noreferrer" className="self-center text-[var(--link)] underline underline-offset-4">
            Google Calendar <span className="sr-only">(new tab)</span>
          </a>
        ) : null}
      </div>
    </div>
  )
}

function Pending({ label }: { label: string }) {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" variant="light" className="self-start" disabled={pending}>
      {pending ? "Working…" : label}
    </Button>
  )
}
