"use client"

import * as React from "react"
import { useFormStatus } from "react-dom"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DatePicker } from "@/components/ui/date-picker"
import { Input } from "@/components/ui/input"
import { addTask, type AddTaskState } from "./actions"

export function AddTaskForm({ todayKey }: { todayKey: string }) {
  const [state, action] = React.useActionState<AddTaskState, FormData>(addTask, {})
  const formRef = React.useRef<HTMLFormElement>(null)

  React.useEffect(() => {
    if (state.ok) formRef.current?.reset()
  }, [state])

  const error = state.fieldErrors?.title ?? state.fieldErrors?.due_on ?? state.message
  return (
    <form ref={formRef} action={action} className="flex flex-col gap-1.5" noValidate>
      <div className="flex flex-wrap gap-2">
        <label htmlFor="new-task" className="sr-only">New task</label>
        <Input
          id="new-task"
          name="title"
          placeholder="Add a task…"
          className="min-w-[12rem] flex-1"
          aria-invalid={state.fieldErrors?.title ? true : undefined}
          aria-describedby={error ? "new-task-error" : undefined}
          maxLength={200}
        />
        <label htmlFor="new-task-due" className="sr-only">Due date</label>
        <DatePicker id="new-task-due" name="due_on" label="Due date" placeholder="No due date" defaultValue={todayKey} today={todayKey} className="w-auto min-w-[10rem]" />
        <AddButton />
      </div>
      {error ? <p id="new-task-error" role="alert" className="text-sm text-[var(--error-text)]">{error}</p> : null}
    </form>
  )
}

function AddButton() {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" variant="light" disabled={pending}>
      <Plus /> {pending ? "Adding…" : "Add"}
    </Button>
  )
}
