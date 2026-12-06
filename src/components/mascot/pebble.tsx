"use client"

import * as React from "react"
import { motion, useReducedMotion } from "motion/react"
import { cn } from "cn"

/**
 * Pebble — Carrel's mascot (D-01: Field Notes direction, flat material).
 * An asymmetric river stone, wider than tall. Vertical ink-pill eyes; expressions come from
 * body-colored eyelid cut-offs (possible because the material is flat). No mouth.
 *
 * Idle: breathes (scale 1.015 over 4 s), blinks every 3–7 s, eyes follow the pointer by ≤ 2px.
 * Reactions fire only on real product events; the same fact must be shown as text nearby.
 *   interview — sits taller (interview tomorrow)
 *   offer     — one hop with smiling eyes (offer received)
 *   inbox     — glances toward the Inbox (an external agent submitted items)
 *   empty     — rests with closed eyes (nothing to do today)
 * Reduced motion: static poses, no blinking, breathing, hopping or tracking.
 * Honesty: an object, not an assistant — never speaks, never "thinks".
 * Decorative (aria-hidden); interactive wrappers provide the accessible name.
 */

export type PebbleMood = "idle" | "interview" | "offer" | "inbox" | "empty"

const BODY =
  "M9.5 37.5C4.5 30.5 6 20 13.5 13.5C21 7 34.5 5.5 45 8.5C54.5 11.5 60.5 19.5 59.5 29C58.5 39 51 45.5 40 47.5C27.5 49.5 15 45.5 9.5 37.5Z"

const EYES = [
  { x: 24.5, y: 19 },
  { x: 37.5, y: 18 },
] as const
const EYE_W = 5
const EYE_H = 10.5

function usePointerOffset(enabled: boolean, ref: React.RefObject<SVGSVGElement | null>) {
  const [offset, setOffset] = React.useState({ x: 0, y: 0 })
  React.useEffect(() => {
    if (!enabled) return
    let frame = 0
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const box = ref.current?.getBoundingClientRect()
        if (!box) return
        const dx = e.clientX - (box.left + box.width / 2)
        const dy = e.clientY - (box.top + box.height / 2)
        const dist = Math.hypot(dx, dy) || 1
        const reach = Math.min(1, dist / 260)
        setOffset({ x: (dx / dist) * 2 * reach, y: (dy / dist) * 1.5 * reach })
      })
    }
    window.addEventListener("pointermove", onMove, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("pointermove", onMove)
    }
  }, [enabled, ref])
  return enabled ? offset : { x: 0, y: 0 }
}

function useBlink(enabled: boolean) {
  const [closed, setClosed] = React.useState(false)
  React.useEffect(() => {
    if (!enabled) return
    let timer: ReturnType<typeof setTimeout>
    const schedule = () => {
      timer = setTimeout(() => {
        setClosed(true)
        timer = setTimeout(() => {
          setClosed(false)
          schedule()
        }, 120)
      }, 3000 + Math.random() * 4000)
    }
    schedule()
    return () => clearTimeout(timer)
  }, [enabled])
  return enabled && closed
}

export function Pebble({
  size = 64,
  mood = "idle",
  className,
}: {
  size?: number
  mood?: PebbleMood
  className?: string
}) {
  const reduce = useReducedMotion() ?? false
  const animate = !reduce
  const ref = React.useRef<SVGSVGElement>(null)
  const tracks = mood === "idle" || mood === "interview"
  const pointer = usePointerOffset(animate && tracks, ref)
  const blink = useBlink(animate && mood !== "empty")

  // Eye position: pointer tracking, or a fixed glance toward the Inbox (up-left).
  const look = mood === "inbox" ? { x: -2, y: -1.2 } : pointer

  // Eyelids as fractions of the eye height.
  const topLid = blink ? 1 : mood === "empty" ? 0.72 : 0
  const bottomLid = mood === "offer" ? 0.55 : 0

  const bodyAnimate = !animate
    ? { scale: mood === "interview" ? 1.04 : 1, y: 0 }
    : mood === "offer"
      ? { scale: 1, y: [0, -7, 0] }
      : mood === "interview"
        ? { scale: 1.045, y: -1 }
        : mood === "empty"
          ? { scale: [1, 1.01, 1], y: 0 }
          : { scale: [1, 1.015, 1], y: 0 }

  const bodyTransition = !animate
    ? { duration: 0 }
    : mood === "offer"
      ? { y: { duration: 0.5, ease: [0.34, 1.4, 0.64, 1] as const, times: [0, 0.45, 1] } }
      : mood === "interview"
        ? { type: "spring" as const, stiffness: 260, damping: 18 }
        : { scale: { duration: mood === "empty" ? 5.5 : 4, repeat: Infinity, ease: "easeInOut" as const } }

  return (
    <svg
      ref={ref}
      aria-hidden
      width={size}
      height={(size * 56) / 64}
      viewBox="0 0 64 56"
      className={cn("overflow-visible", className)}
    >
      <motion.g
        style={{ originX: "50%", originY: "92%" }}
        initial={false}
        animate={bodyAnimate}
        transition={bodyTransition}
      >
        <ellipse cx="33" cy="51.5" rx="20" ry="2.5" fill="var(--opacity-8)" />
        <path d={BODY} fill="var(--mascot-body)" />
        {EYES.map((eye) => {
          return (
            <motion.g key={eye.x} initial={false} animate={{ x: look.x, y: look.y }} transition={{ type: "spring", stiffness: 300, damping: 24 }}>
              <rect x={eye.x} y={eye.y} width={EYE_W} height={EYE_H} rx={EYE_W / 2} fill="var(--ink)" />
              {/* Top eyelid: body-colored cut-off from above. */}
              <motion.rect
                x={eye.x - 1}
                y={eye.y - 1}
                width={EYE_W + 2}
                initial={false}
                animate={{ height: topLid * (EYE_H + 1) }}
                transition={{ duration: animate ? 0.07 : 0 }}
                fill="var(--mascot-body)"
              />
              {/* Bottom eyelid: rounded cut-off from below → smiling eyes. */}
              <motion.ellipse
                cx={eye.x + EYE_W / 2}
                rx={EYE_W}
                initial={false}
                animate={{ cy: eye.y + EYE_H + 2.5 - bottomLid * EYE_H, ry: 2.5 + bottomLid * 1.5 }}
                transition={{ duration: animate ? 0.18 : 0 }}
                fill="var(--mascot-body)"
              />
            </motion.g>
          )
        })}
      </motion.g>
    </svg>
  )
}
