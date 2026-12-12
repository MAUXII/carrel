"use client"

import * as React from "react"
import { useFormStatus } from "react-dom"
import { Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardDescription, CardTitle } from "@/components/ui/card"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogTrigger } from "@/components/ui/dialog"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { deleteAccountAction, type DeleteState } from "./actions"
import { CONFIRM_PHRASE } from "./constants"

export function DeleteAccount() {
  const [state, action] = React.useActionState<DeleteState, FormData>(deleteAccountAction, {})
  const [typed, setTyped] = React.useState("")
  const ready = typed.trim().toLowerCase() === CONFIRM_PHRASE
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <CardTitle>Delete account</CardTitle>
        <CardDescription>
          Removes your account and everything in it: jobs, applications, contacts, documents, tasks, calendar feed and assistant tokens. Download your data first if you want a copy.
        </CardDescription>
      </div>
      <Dialog onOpenChange={(open) => !open && setTyped("")}>
        <DialogTrigger asChild>
          <Button type="button" variant="light" className="self-start">
            <Trash2 /> Delete account
          </Button>
        </DialogTrigger>
        <DialogContent title="Delete your account?">
          <form action={action} className="flex flex-col gap-4">
            <DialogDescription>
              This cannot be undone. Your data is removed right away and cannot be recovered.
            </DialogDescription>
            <Field label={`Type “${CONFIRM_PHRASE}” to confirm`} htmlFor="delete-confirm" error={state.error}>
              <Input id="delete-confirm" name="confirm" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" spellCheck={false} />
            </Field>
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="light">
                  Cancel
                </Button>
              </DialogClose>
              <Submit ready={ready} />
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  )
}

function Submit({ ready }: { ready: boolean }) {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" variant="error" disabled={!ready || pending}>
      {pending ? "Deleting…" : "Delete account"}
    </Button>
  )
}
