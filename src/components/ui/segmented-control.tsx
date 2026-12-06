"use client"

import * as React from "react"
import { cn } from "cn"
import { motion, useReducedMotion } from "motion/react"

/**
 * SegmentedControl — Luma spec: "Button Switcher" (/style-guide/controls, lux-button-switcher).
 *   container: opacity-4 bg, 4px padding (sm 2px), radius --r (squircle)
 *   segment:   padding 4px 12px, 16px/1.5 (sm 5px 8px, 14px), color tertiary-alpha → primary on hover/selected
 *   slider:    white (dark: #fff @ 13%), shadow-xs, radius = container radius − gap, .3s standard easing
 *
 * Adapted interaction (DESIGN.md §6 registry): gooey droplet trail.
 *   Idea source: "Move" effect of liquid-gooey (MIT, Jakubantalik/Libraries.dev) — the goo filter runs on a
 *   separate, aria-hidden silhouette layer so labels stay crisp and real buttons keep focus and semantics.
 *   Implemented from scratch: SVG feGaussianBlur + feColorMatrix alpha threshold on two spring-driven blobs.
 *   At rest the trail is hidden behind the crisp Luma slider, so the resting state matches the spec exactly.
 *   Reduced motion: no goo layer, instant slider move.
 */

type Option<T extends string> = { value: T; label: string; icon?: React.ReactNode }

type SegmentedControlProps<T extends string> = {
  options: readonly Option<T>[]
  value: T
  onValueChange: (value: T) => void
  label: string
  size?: "sm" | "md"
  gooey?: boolean
  className?: string
}

const subscribeNever = () => () => {}

const LEAD = { type: "spring", stiffness: 520, damping: 40, mass: 0.9 } as const
const TRAIL = { type: "spring", stiffness: 170, damping: 20, mass: 1 } as const

export function SegmentedControl<T extends string>({
  options,
  value,
  onValueChange,
  label,
  size = "md",
  gooey = true,
  className,
}: SegmentedControlProps<T>) {
  const reduceMotion = useReducedMotion()
  const filterId = React.useId().replace(/:/g, "")
  const refs = React.useRef<(HTMLButtonElement | null)[]>([])
  const index = Math.max(0, options.findIndex((o) => o.value === value))
  const count = options.length
  const left = `${(index * 100) / count}%`
  const width = `${100 / count}%`
  // The server cannot know the motion preference: render the goo layer only after hydration,
  // so reduced-motion users get the same HTML on both sides (no hydration mismatch).
  const hydrated = React.useSyncExternalStore(subscribeNever, () => true, () => false)
  const showGoo = gooey && hydrated && !reduceMotion

  function onKeyDown(event: React.KeyboardEvent) {
    const keys: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }
    let next = index
    if (event.key in keys) next = (index + keys[event.key] + count) % count
    else if (event.key === "Home") next = 0
    else if (event.key === "End") next = count - 1
    else return
    event.preventDefault()
    onValueChange(options[next].value)
    refs.current[next]?.focus()
  }

  const gap = size === "sm" ? "0.125rem" : "0.25rem"

  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      data-slot="segmented-control"
      style={{ "--seg-gap": gap } as React.CSSProperties}
      className={cn(
        "squircle relative inline-grid rounded-[var(--r)] bg-[var(--segment-bg)] p-[var(--seg-gap)]",
        className
      )}
    >
      <div className="relative grid" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>
        {showGoo ? (
          <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[var(--seg-goo-opacity,1)] dark:[--seg-goo-opacity:0.133]">
            <svg className="absolute size-0" focusable="false">
              <defs>
                <filter id={filterId}>
                  <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="blur" />
                  <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7" />
                </filter>
              </defs>
            </svg>
            <div className="absolute inset-0" style={{ filter: `url(#${filterId})` }}>
              <motion.div
                className="absolute inset-y-0 rounded-[calc(var(--r)-var(--seg-gap))] bg-white"
                initial={false}
                animate={{ left }}
                transition={LEAD}
                style={{ width }}
              />
              <motion.div
                className="absolute inset-y-[18%] rounded-full bg-white"
                initial={false}
                animate={{ left }}
                transition={TRAIL}
                style={{ width }}
              />
            </div>
          </div>
        ) : null}

        <motion.div
          aria-hidden
          className="squircle pointer-events-none absolute inset-y-0 rounded-[calc(var(--r)-var(--seg-gap))] bg-[var(--segment-slider-bg)] shadow-xs"
          initial={false}
          animate={{ left }}
          transition={reduceMotion ? { duration: 0 } : LEAD}
          style={{ width }}
        />

        {options.map((option, i) => {
          const selected = i === index
          return (
            <button
              key={option.value}
              ref={(el) => {
                refs.current[i] = el
              }}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => onValueChange(option.value)}
              className={cn(
                "relative z-10 inline-flex items-center justify-center gap-1.5 rounded-[calc(var(--r)-var(--seg-gap))] whitespace-nowrap transition-colors duration-300 ease-standard",
                "text-[var(--segment-fg)] hover:text-[var(--segment-selected-fg)] aria-checked:text-[var(--segment-selected-fg)]",
                "focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[var(--text-primary)]",
                size === "sm" ? "px-2 py-[5px] text-sm" : "px-3 py-1 text-md",
                "[&_svg]:size-[1em]"
              )}
            >
              {option.icon}
              {option.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
