"use client"

import * as React from "react"
import { cn } from "cn"
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react"
import {
  WEEKDAYS,
  WEEKDAY_NAMES,
  addDaysKey,
  addMonthsKey,
  formatDateKey,
  isDateKey,
  monthGrid,
  monthLabel,
  parseDateKey,
  weekdayIndex,
} from "@/lib/calendar-grid"
import { FormValue, PopoverSheet } from "./popover-sheet"
import { triggerClass } from "./select"

/**
 * DatePicker — replaces <input type="date"> (the browser calendar ignores Luma).
 * Trigger: lux-input with a calendar icon. Popup: lux-menu with a Monday-first month grid.
 * Keys in the grid: arrows move a day or a week, PageUp/PageDown a month (Shift: a year),
 * Home/End the week, Enter/Space choose. Today has the brand dot (DESIGN.md allows it on the Calendar today marker).
 * Value is "YYYY-MM-DD".
 */
type DatePickerProps = {
  id?: string
  name?: string
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  min?: string
  max?: string
  required?: boolean
  disabled?: boolean
  placeholder?: string
  size?: "sm" | "md"
  label?: string
  className?: string
  autoFocus?: boolean
  /** Today in the user's profile time zone; defaults to the device date. */
  today?: string
  "aria-label"?: string
  "aria-describedby"?: string
  "aria-invalid"?: boolean
}

function localTodayKey() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

export function DatePicker({
  id,
  name,
  value,
  defaultValue = "",
  onValueChange,
  min,
  max,
  required,
  disabled,
  placeholder = "Pick a date",
  size = "md",
  label = "Choose a date",
  className,
  autoFocus,
  today,
  ...aria
}: DatePickerProps) {
  const [inner, setInner] = React.useState(defaultValue)
  const current = value ?? inner
  const [open, setOpen] = React.useState(false)
  const triggerRef = React.useRef<HTMLButtonElement>(null)

  const choose = (key: string) => {
    if (value === undefined) setInner(key)
    onValueChange?.(key)
    setOpen(false)
  }

  const shown = isDateKey(current) ? formatDateKey(current) : placeholder
  // A button's name must contain its visible text (WCAG 2.5.3). With a <label for>, name it by
  // the label and the shown value together; with aria-label, append the value.
  const valueId = React.useId()
  const ariaLabel = aria["aria-label"]
  React.useLayoutEffect(() => {
    const button = triggerRef.current
    if (!button || !id || ariaLabel) return
    const label = document.querySelector<HTMLLabelElement>(`label[for="${CSS.escape(id)}"]`)
    if (!label) return
    if (!label.id) label.id = `${id}-label`
    button.setAttribute("aria-labelledby", `${label.id} ${valueId}`)
  }, [id, ariaLabel, valueId])
  const trigger = (
    <button
      ref={triggerRef}
      id={id}
      type="button"
      aria-haspopup="dialog"
      aria-expanded={open}
      disabled={disabled}
      autoFocus={autoFocus}
      data-placeholder={current ? undefined : ""}
      className={triggerClass(size, "w-full justify-start")}
      {...aria}
      aria-label={ariaLabel ? `${ariaLabel}, ${shown}` : undefined}
    >
      <CalendarDays aria-hidden="true" />
      <span id={valueId} className="min-w-0 truncate tabular-nums">{shown}</span>
    </button>
  )

  return (
    <span className={cn("relative inline-flex w-full", className)}>
      <PopoverSheet
        open={open}
        onOpenChange={setOpen}
        trigger={trigger}
        title={label}
        className="p-3 max-sm:px-4"
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          ;(e.currentTarget as HTMLElement | null)?.querySelector<HTMLButtonElement>("[data-day][tabindex='0']")?.focus({ preventScroll: true })
        }}
      >
        <MonthGrid value={current} min={min} max={max} required={required} today={today} onChoose={choose} />
      </PopoverSheet>
      <FormValue
        name={name}
        value={current}
        required={required}
        onReset={() => setInner(defaultValue)}
        onInvalidFocus={() => triggerRef.current?.focus()}
      />
    </span>
  )
}

function MonthGrid({
  value,
  min,
  max,
  required,
  today: todayProp,
  onChoose,
}: {
  value: string
  min?: string
  max?: string
  required?: boolean
  today?: string
  onChoose: (key: string) => void
}) {
  const today = React.useMemo(() => todayProp ?? localTodayKey(), [todayProp])
  const clamp = React.useCallback((key: string) => (min && key < min ? min : max && key > max ? max : key), [min, max])
  const [focus, setFocus] = React.useState(() => clamp(isDateKey(value) ? value : today))
  const { year, month } = parseDateKey(focus)
  const weeks = monthGrid(year, month)
  const gridRef = React.useRef<HTMLTableElement>(null)

  const first = React.useRef(true)
  React.useEffect(() => {
    // Keyboard moves keep focus on the active day. The first focus on open comes from the
    // popover's onOpenAutoFocus, which runs once the focus scope is ready.
    if (first.current) {
      first.current = false
      return
    }
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-day="${focus}"]`)?.focus({ preventScroll: true })
  }, [focus])

  const outOfRange = (key: string) => Boolean((min && key < min) || (max && key > max))

  function onKeyDown(e: React.KeyboardEvent) {
    const shift = e.shiftKey
    const steps: Record<string, () => string> = {
      ArrowLeft: () => addDaysKey(focus, -1),
      ArrowRight: () => addDaysKey(focus, 1),
      ArrowUp: () => addDaysKey(focus, -7),
      ArrowDown: () => addDaysKey(focus, 7),
      PageUp: () => addMonthsKey(focus, shift ? -12 : -1),
      PageDown: () => addMonthsKey(focus, shift ? 12 : 1),
      Home: () => addDaysKey(focus, -weekdayIndex(focus)),
      End: () => addDaysKey(focus, 6 - weekdayIndex(focus)),
    }
    const step = steps[e.key]
    if (!step) return
    e.preventDefault()
    setFocus(clamp(step()))
  }

  const prevDisabled = Boolean(min && addMonthsKey(focus, -1).slice(0, 7) < min.slice(0, 7))
  const nextDisabled = Boolean(max && addMonthsKey(focus, 1).slice(0, 7) > max.slice(0, 7))
  const navButton =
    "grid size-7 place-content-center rounded-[0.375rem] text-[var(--text-tertiary-alpha)] transition-colors duration-200 hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--text-primary)] disabled:pointer-events-none disabled:opacity-40 max-sm:size-10 [&_svg]:size-4"

  return (
    <div className="flex w-[16.5rem] flex-col gap-2 max-sm:w-full">
      <div className="flex items-center justify-between">
        <button type="button" className={navButton} aria-label="Previous month" disabled={prevDisabled} onClick={() => setFocus(clamp(addMonthsKey(focus, -1)))}>
          <ChevronLeft />
        </button>
        <p className="text-sm font-semibold" aria-live="polite">
          {monthLabel(year, month)}
        </p>
        <button type="button" className={navButton} aria-label="Next month" disabled={nextDisabled} onClick={() => setFocus(clamp(addMonthsKey(focus, 1)))}>
          <ChevronRight />
        </button>
      </div>
      <table ref={gridRef} role="grid" aria-label={monthLabel(year, month)} className="w-full border-collapse" onKeyDown={onKeyDown}>
        <thead>
          <tr>
            {WEEKDAYS.map((d, i) => (
              <th key={d} scope="col" abbr={WEEKDAY_NAMES[i]} className="h-7 text-center text-xs font-medium text-[var(--text-muted)]">
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0]}>
              {week.map((key) => {
                const inMonth = parseDateKey(key).month === month
                const selected = key === value
                const isToday = key === today
                const disabled = outOfRange(key)
                return (
                  <td key={key} aria-selected={selected} className="p-0 text-center">
                    <button
                      type="button"
                      data-day={key}
                      tabIndex={key === focus ? 0 : -1}
                      disabled={disabled}
                      aria-current={isToday ? "date" : undefined}
                      aria-label={formatDateKey(key, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
                      onClick={() => onChoose(key)}
                      onFocus={() => key !== focus && setFocus(key)}
                      className={cn(
                        "relative mx-auto grid size-8 place-content-center rounded-[0.375rem] text-sm tabular-nums outline-none transition-colors duration-150 max-sm:size-10 max-sm:text-md",
                        "hover:bg-[var(--bg-hover)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--text-primary)]",
                        !inMonth && "text-[var(--text-muted)]",
                        selected && "bg-[var(--text-primary)] font-semibold text-[var(--bg-primary)] hover:bg-[var(--text-primary)]",
                        disabled && "pointer-events-none opacity-35"
                      )}
                    >
                      {parseDateKey(key).day}
                      {isToday ? (
                        <span
                          aria-hidden="true"
                          className={cn("absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full", selected ? "bg-[var(--bg-primary)]" : "bg-[var(--brand)]")}
                        />
                      ) : null}
                    </button>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex items-center justify-between border-t border-[var(--divider)] pt-2">
        <button
          type="button"
          className="rounded-[0.375rem] px-2 py-1 text-sm font-medium transition-colors duration-200 hover:bg-[var(--bg-hover)] focus-visible:outline-2 focus-visible:outline-[var(--text-primary)] disabled:opacity-40 max-sm:py-2"
          disabled={outOfRange(today)}
          onClick={() => onChoose(today)}
        >
          Today
        </button>
        {!required && value ? (
          <button
            type="button"
            className="rounded-[0.375rem] px-2 py-1 text-sm text-[var(--text-muted)] transition-colors duration-200 hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--text-primary)] max-sm:py-2"
            onClick={() => onChoose("")}
          >
            Clear
          </button>
        ) : null}
      </div>
    </div>
  )
}
