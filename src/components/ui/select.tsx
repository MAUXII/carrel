"use client"

import * as React from "react"
import { cn } from "cn"
import { Command } from "cmdk"
import { Select as S } from "radix-ui"
import { Check, ChevronDown, ChevronsUpDown, ChevronUp, Search } from "lucide-react"
import { inputBase } from "./input"
import { FormValue, PopoverSheet, menuSurface, useIsMobile } from "./popover-sheet"

/**
 * Select — replaces the native <select> (its menu is drawn by the OS and ignores Luma).
 * Trigger: lux-input. Menu: lux-menu, items 30px, check on the chosen one.
 * Short lists use a Radix listbox (type-ahead, arrows). Long lists (> 12) add a search field.
 * Phones get a bottom sheet. Works in plain forms through `name` and `required`.
 */
export type SelectOption = { value: string; label: string; hint?: string }

type SelectProps = {
  id?: string
  name?: string
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  options: SelectOption[]
  placeholder?: string
  size?: "sm" | "md"
  disabled?: boolean
  required?: boolean
  searchable?: boolean
  /** Title of the phone sheet and the popup's accessible name. */
  label?: string
  className?: string
  "aria-label"?: string
  "aria-describedby"?: string
  "aria-invalid"?: boolean
}

/** Radix forbids "" as an item value; an empty option ("No company") maps to this sentinel. */
export const EMPTY = "__empty__"
export const toItemValue = (v: string) => (v === "" ? EMPTY : v)
export const fromItemValue = (v: string) => (v === EMPTY ? "" : v)

const triggerSizes = { sm: "h-[1.875rem] pl-2.5 pr-2 text-sm", md: "h-[2.375rem] pl-3.5 pr-2.5 text-md" } as const

export const triggerClass = (size: "sm" | "md", className?: string) =>
  cn(
    inputBase,
    triggerSizes[size],
    "inline-flex cursor-pointer items-center justify-between gap-2 text-left aria-expanded:border-[var(--input-focus-border)] data-[state=open]:border-[var(--input-focus-border)] focus-visible:border-[var(--input-focus-border)] data-[placeholder]:text-[var(--text-muted)] [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-[var(--text-tertiary-alpha)]",
    className
  )

const itemClass =
  "relative flex min-h-[1.875rem] cursor-pointer items-center gap-2 rounded-[0.25rem] py-1 pr-8 pl-2 text-sm leading-[1.5] outline-none select-none data-[highlighted]:bg-[var(--bg-hover)] data-[selected=true]:bg-[var(--bg-hover)] aria-disabled:pointer-events-none aria-disabled:opacity-50 max-sm:min-h-11 max-sm:pl-3 max-sm:text-md"

export function Select({
  id,
  name,
  value,
  defaultValue = "",
  onValueChange,
  options,
  placeholder = "Choose…",
  size = "md",
  disabled,
  required,
  searchable,
  label,
  className,
  ...aria
}: SelectProps) {
  const [inner, setInner] = React.useState(defaultValue)
  const current = value ?? inner
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const mobile = useIsMobile()
  const search = searchable ?? options.length > 12

  const choose = (v: string) => {
    if (value === undefined) setInner(v)
    onValueChange?.(v)
  }

  const formValue = (
    <FormValue
      name={name}
      value={current}
      required={required}
      onReset={() => setInner(defaultValue)}
      onInvalidFocus={() => triggerRef.current?.focus()}
    />
  )

  if (!search && !mobile) {
    return (
      <span className={cn("relative inline-flex w-full", className)}>
        <S.Root value={current === "" && !options.some((o) => o.value === "") ? "" : toItemValue(current)} onValueChange={(v) => choose(fromItemValue(v))} disabled={disabled}>
          <S.Trigger ref={triggerRef} id={id} className={triggerClass(size, "w-full")} {...aria}>
            <span className="min-w-0 truncate">
              <S.Value placeholder={placeholder} />
            </span>
            <S.Icon asChild>
              <ChevronDown aria-hidden="true" />
            </S.Icon>
          </S.Trigger>
          <S.Portal>
            <S.Content
              position="popper"
              sideOffset={6}
              collisionPadding={12}
              className={cn(
                "z-50 max-h-[min(var(--radix-select-content-available-height),20rem)] min-w-[max(var(--radix-select-trigger-width),10rem)] overflow-hidden",
                menuSurface,
                "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[side=bottom]:slide-in-from-top-1 data-[side=top]:slide-in-from-bottom-1 motion-reduce:animate-none"
              )}
            >
              <S.ScrollUpButton className="flex h-6 items-center justify-center text-[var(--text-tertiary-alpha)]">
                <ChevronUp className="size-4" />
              </S.ScrollUpButton>
              <S.Viewport className="p-1">
                {options.map((o) => (
                  <S.Item key={o.value} value={toItemValue(o.value)} className={itemClass}>
                    <S.ItemText>{o.label}</S.ItemText>
                    {o.hint ? <span className="ml-auto truncate text-xs text-[var(--text-muted)]">{o.hint}</span> : null}
                    <S.ItemIndicator className="absolute right-2 grid size-4 place-content-center">
                      <Check className="size-4" />
                    </S.ItemIndicator>
                  </S.Item>
                ))}
              </S.Viewport>
              <S.ScrollDownButton className="flex h-6 items-center justify-center text-[var(--text-tertiary-alpha)]">
                <ChevronDown className="size-4" />
              </S.ScrollDownButton>
            </S.Content>
          </S.Portal>
        </S.Root>
        {formValue}
      </span>
    )
  }

  return (
    <span className={cn("relative inline-flex w-full", className)}>
      <SearchSelect
        triggerRef={triggerRef}
        id={id}
        current={current}
        options={options}
        placeholder={placeholder}
        size={size}
        disabled={disabled}
        search={search}
        label={label ?? aria["aria-label"] ?? placeholder}
        onChoose={choose}
        aria={aria}
      />
      {formValue}
    </span>
  )
}

function SearchSelect({
  triggerRef,
  id,
  current,
  options,
  placeholder,
  size,
  disabled,
  search,
  label,
  onChoose,
  aria,
}: {
  triggerRef: React.RefObject<HTMLButtonElement | null>
  id?: string
  current: string
  options: SelectOption[]
  placeholder: string
  size: "sm" | "md"
  disabled?: boolean
  search: boolean
  label: string
  onChoose: (v: string) => void
  aria: Pick<SelectProps, "aria-label" | "aria-describedby" | "aria-invalid">
}) {
  const [open, setOpen] = React.useState(false)
  const listId = React.useId()
  const listRef = React.useRef<HTMLDivElement>(null)
  const selected = options.find((o) => o.value === current)

  React.useEffect(() => {
    if (!open) return
    const frame = requestAnimationFrame(() => {
      listRef.current?.querySelector("[data-selected=true]")?.scrollIntoView({ block: "center" })
    })
    return () => cancelAnimationFrame(frame)
  }, [open])

  const trigger = (
    <button
      ref={triggerRef}
      id={id}
      type="button"
      role="combobox"
      aria-haspopup="listbox"
      aria-expanded={open}
      aria-controls={open ? listId : undefined}
      disabled={disabled}
      data-placeholder={selected ? undefined : ""}
      className={triggerClass(size, "w-full")}
      onKeyDown={(e) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault()
          setOpen(true)
        }
      }}
      {...aria}
    >
      <span className="min-w-0 truncate">{selected?.label ?? placeholder}</span>
      <ChevronsUpDown aria-hidden="true" />
    </button>
  )

  return (
    <PopoverSheet open={open} onOpenChange={setOpen} trigger={trigger} title={label} className="w-[var(--radix-popover-trigger-width)] min-w-[16rem] p-0 max-sm:w-auto">
      <Command loop defaultValue={toItemValue(current)} label={label} className="flex min-h-0 flex-col">
        {search ? (
          <div className="flex items-center gap-2 border-b border-[var(--divider)] px-3 max-sm:mx-3 max-sm:mb-1 max-sm:rounded-[0.5rem] max-sm:border max-sm:bg-[var(--input-bg)]">
            <Search className="size-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
            <Command.Input placeholder="Search…" className="h-9 w-full bg-transparent text-sm outline-none placeholder:text-[var(--text-placeholder)] max-sm:h-11 max-sm:text-md" />
          </div>
        ) : (
          // cmdk needs a focus target for keyboard use when there is no search field.
          <Command.Input aria-label={label} className="sr-only" />
        )}
        <Command.List ref={listRef} id={listId} className="max-h-[min(60vh,18rem)] overflow-y-auto overscroll-contain p-1 max-sm:max-h-none">
          <Command.Empty className="px-3 py-6 text-center text-sm text-[var(--text-muted)]">No matches</Command.Empty>
          {options.map((o) => (
            <Command.Item
              key={o.value}
              value={toItemValue(o.value)}
              keywords={[o.label, o.hint ?? ""]}
              onSelect={() => {
                onChoose(o.value)
                setOpen(false)
              }}
              className={itemClass}
            >
              <span className="min-w-0 truncate">{o.label}</span>
              {o.hint ? <span className="ml-auto max-w-[45%] truncate text-xs text-[var(--text-muted)]">{o.hint}</span> : null}
              {o.value === current ? <Check aria-hidden="true" className="absolute right-2 size-4" /> : null}
            </Command.Item>
          ))}
        </Command.List>
      </Command>
    </PopoverSheet>
  )
}
