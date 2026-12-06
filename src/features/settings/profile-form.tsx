"use client"

import * as React from "react"
import { toast } from "sonner"
import { cn } from "cn"
import { LocateFixed } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Field } from "@/components/ui/field"
import { Input, inputBase } from "@/components/ui/input"
import { saveProfile, type ProfileFormState } from "./actions"
import type { Profile } from "@/server/services/profile"

export function ProfileForm({ profile, timeZones }: { profile: Profile; timeZones: string[] }) {
  const [state, action, pending] = React.useActionState<ProfileFormState, FormData>(saveProfile, {})
  const [tz, setTz] = React.useState(profile.timezone)

  React.useEffect(() => {
    if (state.ok) toast.success("Profile saved")
  }, [state])

  const detected = typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : undefined
  const options = timeZones.includes(tz) ? timeZones : [tz, ...timeZones]

  return (
    // onSubmit instead of action={...}: React resets action forms after submit, which
    // dropped the controlled time-zone select back to its first option.
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        React.startTransition(() => action(data))
      }}
      className="flex max-w-[30rem] flex-col gap-5"
      noValidate
    >
      {state.message ? <p role="alert" className="text-sm text-[var(--error-text)]">{state.message}</p> : null}
      <Field label="Name" htmlFor="display_name" error={state.fieldErrors?.display_name}>
        <Input id="display_name" name="display_name" defaultValue={profile.display_name ?? ""} autoComplete="name" required />
      </Field>
      <Field label="Headline" htmlFor="headline" error={state.fieldErrors?.headline} description="Optional. For example: Product designer, open to remote roles.">
        <Input id="headline" name="headline" defaultValue={profile.headline ?? ""} />
      </Field>
      <Field label="Time zone" htmlFor="timezone" error={state.fieldErrors?.timezone} description="Today, due dates and interview times use this zone.">
        <div className="flex gap-2">
          <select
            id="timezone"
            name="timezone"
            value={tz}
            onChange={(e) => setTz(e.target.value)}
            className={cn(inputBase, "h-[2.375rem] flex-1 px-3 text-md")}
          >
            {options.map((z) => (
              <option key={z} value={z}>
                {z.replaceAll("_", " ")}
              </option>
            ))}
          </select>
          {detected && detected !== tz ? (
            <Button type="button" variant="light" onClick={() => setTz(detected)}>
              <LocateFixed /> Use {detected.split("/").pop()?.replaceAll("_", " ")}
            </Button>
          ) : null}
        </div>
      </Field>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-md font-medium">Week starts on</legend>
        <div className="flex gap-4">
          {[
            { v: 1, l: "Monday" },
            { v: 0, l: "Sunday" },
          ].map((o) => (
            <label key={o.v} className="flex items-center gap-2 text-md">
              <input type="radio" name="week_start" value={o.v} defaultChecked={profile.week_start === o.v} className="size-4 accent-[var(--text-primary)]" />
              {o.l}
            </label>
          ))}
        </div>
      </fieldset>
      <Button type="submit" className="self-start" disabled={pending}>
        {pending ? "Saving…" : "Save profile"}
      </Button>
    </form>
  )
}
