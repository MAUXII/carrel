"use client"

import * as React from "react"
import { timeSteps } from "@/lib/calendar-grid"
import { Select } from "./select"

/** TimeField — replaces <input type="time">. A Select of quarter hours ("HH:MM", 24-hour); type "10:3" to jump. */
export function TimeField({
  defaultValue,
  value,
  ...props
}: Omit<React.ComponentProps<typeof Select>, "options" | "searchable">) {
  const options = React.useMemo(() => timeSteps(value ?? defaultValue).map((t) => ({ value: t, label: t })), [value, defaultValue])
  return <Select {...props} value={value} defaultValue={defaultValue} options={options} searchable={false} placeholder="--:--" />
}
