"use client"

import * as React from "react"
import { cn } from "cn"
import { FileUp } from "lucide-react"

/**
 * FileField — replaces the bare <input type="file"> ("Choose file · No file chosen" is browser chrome).
 * A dashed drop zone: click, Enter/Space or drop a file. Shows the chosen name and size.
 * The real input stays in the form, so `name`, `accept` and `required` keep working.
 */
type FileFieldProps = {
  id: string
  name?: string
  accept?: string
  required?: boolean
  title?: string
  hint?: string
  icon?: React.ReactNode
  compact?: boolean
  onFileChange?: (file: File | null, event: React.ChangeEvent<HTMLInputElement>) => void
  className?: string
  "aria-describedby"?: string
  "aria-invalid"?: boolean
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export function FileField({
  id,
  name,
  accept,
  required,
  title = "Choose a file",
  hint,
  icon,
  compact,
  onFileChange,
  className,
  ...aria
}: FileFieldProps) {
  const inputRef = React.useRef<HTMLInputElement>(null)
  const [file, setFile] = React.useState<{ name: string; size: number } | null>(null)
  const [over, setOver] = React.useState(false)

  React.useEffect(() => {
    const form = inputRef.current?.form
    if (!form) return
    const clear = () => setFile(null)
    form.addEventListener("reset", clear)
    return () => form.removeEventListener("reset", clear)
  }, [])

  return (
    <label
      htmlFor={id}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        const input = inputRef.current
        if (!input || !e.dataTransfer.files.length) return
        const dt = new DataTransfer()
        dt.items.add(e.dataTransfer.files[0])
        input.files = dt.files
        input.dispatchEvent(new Event("change", { bubbles: true }))
      }}
      className={cn(
        "squircle flex cursor-pointer items-center justify-center gap-3 rounded-[var(--r-card)] border border-dashed border-[var(--border-secondary)] bg-[var(--opacity-4)] text-center transition-colors duration-300 hover:border-[var(--border-primary)] hover:bg-[var(--bg-hover)]",
        "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--text-primary)]",
        compact ? "min-h-[3.25rem] px-4 py-2 text-left" : "min-h-32 flex-col px-4 py-6",
        over && "border-[var(--text-primary)] bg-[var(--opacity-8)]",
        aria["aria-invalid"] && "border-[var(--error)]",
        className
      )}
    >
      <span className="grid size-8 shrink-0 place-content-center rounded-full bg-[var(--button-light-bg)] text-[var(--text-tertiary-alpha)] [&_svg]:size-4" aria-hidden="true">
        {icon ?? <FileUp />}
      </span>
      <span className={cn("flex min-w-0 flex-col", compact ? "flex-1" : "items-center")}>
        <span className="max-w-full truncate text-md font-medium">{file ? file.name : over ? "Drop to choose" : title}</span>
        <span className="text-sm text-[var(--text-muted)]">
          {file ? `${formatBytes(file.size)} · Click to change` : (hint ?? "Click or drop a file here")}
        </span>
      </span>
      <input
        ref={inputRef}
        id={id}
        name={name}
        type="file"
        accept={accept}
        required={required}
        className="sr-only"
        onChange={(e) => {
          const picked = e.target.files?.[0] ?? null
          setFile(picked ? { name: picked.name, size: picked.size } : null)
          onFileChange?.(picked, e)
        }}
        {...aria}
      />
    </label>
  )
}
