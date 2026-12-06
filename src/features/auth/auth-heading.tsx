export function AuthHeading({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-10 flex flex-col gap-3">
      <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">{title}</h1>
      {children ? <p className="text-base text-[var(--text-muted)]">{children}</p> : null}
    </div>
  )
}
