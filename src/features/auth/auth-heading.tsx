export function AuthHeading({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-1.5">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {children ? <p className="text-md text-[var(--text-secondary-alpha)]">{children}</p> : null}
    </div>
  )
}
