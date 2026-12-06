"use client"

import * as React from "react"
import { toast } from "sonner"
import { ArrowDown, ArrowUp, Plus, Settings2, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTrigger } from "@/components/ui/dialog"
import { Input, inputBase } from "@/components/ui/input"
import type { Stage } from "@/server/services/pipeline"
import { addStage, editStage, removeStage, saveStageOrder } from "./actions"
import { STAGE_KIND_LABEL } from "./labels"

const KINDS = Object.entries(STAGE_KIND_LABEL)
const selectClass = `${inputBase} h-[1.875rem] w-auto px-2 text-sm`

export function StageSettings({ stages }: { stages: Stage[] }) {
  const [busy, setBusy] = React.useState(false)
  const [newName, setNewName] = React.useState("")
  const [newKind, setNewKind] = React.useState("active")
  const [error, setError] = React.useState<string | null>(null)

  async function run(fn: () => Promise<{ ok: true } | { ok: false; error: string }>, success?: string) {
    setBusy(true)
    setError(null)
    const r = await fn().catch(() => ({ ok: false as const, error: "Something went wrong. Try again." }))
    setBusy(false)
    if (!r.ok) setError(r.error)
    else if (success) toast.success(success)
    return r.ok
  }

  function move(index: number, delta: number) {
    const ids = stages.map((s) => s.id)
    const [id] = ids.splice(index, 1)
    ids.splice(index + delta, 0, id)
    void run(() => saveStageOrder(ids)).then(() =>
      requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-stage-move="${id}:${delta}"]`)?.focus()),
    )
  }

  return (
    <Dialog onOpenChange={() => setError(null)}>
      <DialogTrigger asChild>
        <Button size="sm" variant="light">
          <Settings2 /> Stages
        </Button>
      </DialogTrigger>
      <DialogContent title="Pipeline stages" className="max-w-[560px]">
        <div className="flex flex-col gap-4">
          <DialogDescription>Rename, reorder or add stages. A stage can be deleted once it is empty. The type decides what Carrel asks when a card arrives.</DialogDescription>
          <ol className="flex flex-col gap-2" aria-label="Stages">
            {stages.map((s, i) => (
              <li key={s.id} className="flex items-center gap-2">
                <label htmlFor={`stage-name-${s.id}`} className="sr-only">
                  Name of stage {i + 1}
                </label>
                <Input
                  id={`stage-name-${s.id}`}
                  size="sm"
                  defaultValue={s.name}
                  maxLength={60}
                  className="flex-1"
                  disabled={busy}
                  onBlur={(e) => {
                    const v = e.target.value.trim()
                    if (v && v !== s.name) void run(() => editStage(s.id, { name: v }), "Stage renamed")
                    else e.target.value = s.name
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur()
                  }}
                />
                <label htmlFor={`stage-kind-${s.id}`} className="sr-only">
                  Type of {s.name}
                </label>
                <select
                  id={`stage-kind-${s.id}`}
                  className={selectClass}
                  defaultValue={s.kind}
                  disabled={busy}
                  onChange={(e) => {
                    const select = e.currentTarget
                    void run(() => editStage(s.id, { kind: select.value })).then((ok) => {
                      if (!ok) select.value = s.kind
                    })
                  }}
                >
                  {KINDS.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
                <Button
                  size="sm"
                  variant="naked"
                  shape="icon"
                  aria-label={`Move ${s.name} up`}
                  data-stage-move={`${s.id}:-1`}
                  disabled={busy || i === 0}
                  onClick={() => move(i, -1)}
                >
                  <ArrowUp />
                </Button>
                <Button
                  size="sm"
                  variant="naked"
                  shape="icon"
                  aria-label={`Move ${s.name} down`}
                  data-stage-move={`${s.id}:1`}
                  disabled={busy || i === stages.length - 1}
                  onClick={() => move(i, 1)}
                >
                  <ArrowDown />
                </Button>
                <Button
                  size="sm"
                  variant="naked"
                  shape="icon"
                  aria-label={`Delete ${s.name}`}
                  disabled={busy}
                  onClick={() => void run(() => removeStage(s.id), `Deleted ${s.name}`)}
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ol>
          <form
            className="flex flex-wrap items-center gap-2 border-t border-[var(--divider)] pt-4"
            onSubmit={(e) => {
              e.preventDefault()
              const name = newName.trim()
              if (!name) {
                setError("Enter a name for the new stage.")
                return
              }
              void run(() => addStage(name, newKind), `Added ${name}`).then((ok) => ok && setNewName(""))
            }}
          >
            <label htmlFor="new-stage-name" className="sr-only">
              New stage name
            </label>
            <Input
              id="new-stage-name"
              size="sm"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="New stage"
              maxLength={60}
              className="min-w-[10rem] flex-1"
            />
            <label htmlFor="new-stage-kind" className="sr-only">
              New stage type
            </label>
            <select id="new-stage-kind" className={selectClass} value={newKind} onChange={(e) => setNewKind(e.target.value)}>
              {KINDS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <Button size="sm" type="submit" disabled={busy}>
              <Plus /> Add stage
            </Button>
          </form>
          {error ? (
            <p role="alert" className="text-sm text-[var(--error-text)]">
              {error}
            </p>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  )
}
