"use client"

import * as React from "react"
import { toast } from "sonner"
import { cn } from "cn"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import type { TodayTask } from "@/server/services/today"
import { toggleTask } from "./actions"

export function TaskList({ tasks, timeZone }: { tasks: TodayTask[]; timeZone: string }) {
  const [done, setDone] = React.useState<Set<string>>(new Set())
  const [, startTransition] = React.useTransition()

  const onToggle = (task: TodayTask, checked: boolean) => {
    setDone((prev) => {
      const next = new Set(prev)
      if (checked) next.add(task.id)
      else next.delete(task.id)
      return next
    })
    startTransition(async () => {
      try {
        await toggleTask(task.id, checked)
        if (checked) toast.success("Task completed", { description: task.title })
      } catch {
        setDone((prev) => {
          const next = new Set(prev)
          next.delete(task.id)
          return next
        })
        toast.error("Could not update the task. Try again.")
      }
    })
  }

  const dueFmt = new Intl.DateTimeFormat("en", { timeZone, month: "short", day: "numeric" })
  const timeFmt = new Intl.DateTimeFormat("en", { timeZone, hour: "numeric", minute: "2-digit" })

  return (
    <ul className="flex flex-col">
      {tasks.map((task) => {
        const checked = done.has(task.id)
        const id = `task-${task.id}`
        return (
          <li key={task.id} className="flex min-h-11 items-center gap-3 border-b border-[var(--divider)] py-2 last:border-b-0">
            <Checkbox id={id} checked={checked} onCheckedChange={(v) => onToggle(task, v === true)} />
            <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
              <span className={cn("block text-md", checked && "text-[var(--text-muted)] line-through")}>{task.title}</span>
              {task.context ? <span className="block truncate text-sm text-[var(--text-muted)]">{task.context}</span> : null}
            </label>
            {task.overdue ? (
              <Badge tone="error">Overdue · {dueFmt.format(new Date(task.due_at))}</Badge>
            ) : task.all_day ? null : (
              <span className="text-sm text-[var(--text-muted)] tabular-nums">{timeFmt.format(new Date(task.due_at))}</span>
            )}
          </li>
        )
      })}
    </ul>
  )
}
