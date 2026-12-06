"use client"

import * as React from "react"
import Link from "next/link"
import { useFormStatus } from "react-dom"
import { Eye, EyeOff } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field } from "@/components/ui/field"
import { requestPasswordReset, signIn, signInWithGitHub, signUp, updatePassword } from "./actions"
import type { FormState } from "./schemas"

function Submit({ children, pendingLabel }: { children: React.ReactNode; pendingLabel: string }) {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" size="lg" className="w-full" disabled={pending} aria-disabled={pending}>
      {pending ? pendingLabel : children}
    </Button>
  )
}

function FormMessage({ state }: { state: FormState }) {
  if (!state.message) return null
  return (
    <p role="alert" className="squircle rounded-[var(--r)] bg-[color-mix(in_srgb,var(--error)_10%,transparent)] px-3 py-2 text-sm text-[var(--error-text)]">
      {state.message}
    </p>
  )
}

function PasswordInput({ id, name, autoComplete, ...rest }: React.ComponentProps<typeof Input>) {
  const [visible, setVisible] = React.useState(false)
  return (
    <div className="relative">
      <Input id={id} name={name} type={visible ? "text" : "password"} autoComplete={autoComplete} className="pr-11" {...rest} />
      <Button
        type="button"
        variant="naked"
        size="sm"
        shape="icon"
        className="absolute top-1/2 right-1 -translate-y-1/2"
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        onClick={() => setVisible((v) => !v)}
      >
        {visible ? <EyeOff /> : <Eye />}
      </Button>
    </div>
  )
}

export function GitHubButton({ next }: { next?: string }) {
  return (
    <form action={signInWithGitHub}>
      <input type="hidden" name="next" value={next ?? "/today"} />
      <GitHubSubmit />
    </form>
  )
}

function GitHubSubmit() {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" variant="outline" size="lg" className="w-full" disabled={pending}>
      <svg viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
        <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
      </svg>
      {pending ? "Opening GitHub…" : "Continue with GitHub"}
    </Button>
  )
}

function Divider() {
  return (
    <div className="flex items-center gap-3 text-sm text-[var(--text-muted)]" aria-hidden="true">
      <span className="h-px flex-1 bg-[var(--divider)]" /> or <span className="h-px flex-1 bg-[var(--divider)]" />
    </div>
  )
}

export function SignInForm({ next }: { next?: string }) {
  const [state, action] = React.useActionState(signIn, {})
  return (
    <div className="flex flex-col gap-5">
      <GitHubButton next={next} />
      <Divider />
      <form action={action} className="flex flex-col gap-4" noValidate>
        <input type="hidden" name="next" value={next ?? "/today"} />
        <FormMessage state={state} />
        <Field label="Email" htmlFor="email" error={state.fieldErrors?.email}>
          <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.values?.email} />
        </Field>
        <Field label="Password" htmlFor="password" error={state.fieldErrors?.password}>
          <PasswordInput id="password" name="password" autoComplete="current-password" required />
        </Field>
        <Link href="/forgot-password" className="-mt-1 self-end text-sm text-[var(--link)] underline-offset-4 hover:underline">
          Forgot password?
        </Link>
        <Submit pendingLabel="Signing in…">Sign in</Submit>
      </form>
    </div>
  )
}

export function SignUpForm() {
  const [state, action] = React.useActionState(signUp, {})
  return (
    <div className="flex flex-col gap-5">
      <GitHubButton />
      <Divider />
      <form action={action} className="flex flex-col gap-4" noValidate>
        <FormMessage state={state} />
        <Field label="Email" htmlFor="email" error={state.fieldErrors?.email}>
          <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.values?.email} />
        </Field>
        <Field label="Password" htmlFor="password" error={state.fieldErrors?.password} description="At least 8 characters.">
          <PasswordInput id="password" name="password" autoComplete="new-password" required minLength={8} />
        </Field>
        <Submit pendingLabel="Creating account…">Create account</Submit>
      </form>
    </div>
  )
}

export function ForgotPasswordForm() {
  const [state, action] = React.useActionState(requestPasswordReset, {})
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormMessage state={state} />
      <Field label="Email" htmlFor="email" error={state.fieldErrors?.email}>
        <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.values?.email} />
      </Field>
      <Submit pendingLabel="Sending…">Send reset link</Submit>
    </form>
  )
}

export function ResetPasswordForm() {
  const [state, action] = React.useActionState(updatePassword, {})
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormMessage state={state} />
      <Field label="New password" htmlFor="password" error={state.fieldErrors?.password} description="At least 8 characters.">
        <PasswordInput id="password" name="password" autoComplete="new-password" required minLength={8} />
      </Field>
      <Field label="Confirm password" htmlFor="confirm" error={state.fieldErrors?.confirm}>
        <PasswordInput id="confirm" name="confirm" autoComplete="new-password" required />
      </Field>
      <Submit pendingLabel="Saving…">Save new password</Submit>
    </form>
  )
}
