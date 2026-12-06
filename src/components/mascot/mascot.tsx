"use client"

import * as React from "react"
import { mountAvatar, type AvatarOptions, type MountedAvatar } from "open-bot-avatar/dom"
import { cn } from "cn"
import { cat } from "./cat"
import { boop, BOOP_S, celebrate, interview, notice } from "./poses"

/**
 * Carrel's mascot: the gallery cat from open-bot-avatar (MIT), drawn flat.
 * Amber body (`--mascot-body`), ink eyes. Volume comes from the renderer; the
 * finish is the built-in flat material (not fluffy, not glass).
 *
 * Pointer: idle follows the cursor. A large idle cat also hops. Hover lifts it.
 * Click on a large cat plays one celebration: the body turns inside a ribbon
 * cage (the editor's "done" aura), then settles. A small cat only crouches and hops.
 *
 * Moods fire only for a real product fact, and that fact is written next to it.
 * Offer keeps the celebration. Inbox sweeps one ribbon band (the editor's
 * "working" aura) and looks left. Empty uses the waiting lean. Thinking and
 * blocked marks are never used: they replace the body and read as an assistant.
 * Reduced motion holds a still pose and leaves the ribbons out.
 * Decorative (`label: ""`); the control around it provides the accessible name.
 */

export type MascotMood = "idle" | "interview" | "offer" | "inbox" | "empty"

/** Same hex as `--mascot-body`. The canvas paints a hex so a re-render cannot drop it. */
const BODY = "#f8a01c"
const EYE = "#151515"

type Phase = "rest" | "notice" | "boop" | "aura"

/** One celebration turn. The ribbons draw back in just after this. */
const AURA_S = 4.2
/** Ribbons need room. Below this, a click is only the short hop. */
const AURA_MIN = 48

function lookFor(
  mood: MascotMood,
  phase: Phase,
  boopKey: string,
  size: number,
): Pick<AvatarOptions, "state" | "mood" | "followPointer" | "lookAt"> {
  if (phase === "aura") {
    // A new id each click, so the turn starts again instead of carrying on.
    return { state: { ...celebrate, id: boopKey }, mood: "happy", followPointer: true, lookAt: null }
  }
  if (phase === "boop") {
    return { state: { ...boop, id: boopKey }, mood: "happy", followPointer: true, lookAt: null }
  }
  if (phase === "notice") {
    return { state: notice, mood: mood === "offer" || mood === "idle" ? "happy" : "neutral", followPointer: true, lookAt: null }
  }
  switch (mood) {
    case "interview":
      return { state: interview, mood: "neutral", followPointer: true, lookAt: null }
    case "offer":
      return { state: celebrate, mood: "happy", followPointer: true, lookAt: null }
    case "inbox":
      return { state: "working", mood: "neutral", followPointer: false, lookAt: null }
    case "empty":
      return { state: "waiting", mood: "neutral", followPointer: false, lookAt: null }
    default:
      return { state: "idle", mood: size >= AURA_MIN ? "happy" : "neutral", followPointer: true, lookAt: null }
  }
}

export function Mascot({
  size = 40,
  mood = "idle",
  className,
}: {
  size?: number
  mood?: MascotMood
  className?: string
}) {
  const host = React.useRef<HTMLDivElement>(null)
  const avatar = React.useRef<MountedAvatar | null>(null)
  const hovering = React.useRef(false)
  const [phase, setPhase] = React.useState<Phase>("rest")
  const [boopKey, setBoopKey] = React.useState("boop-0")
  const timer = React.useRef<number | null>(null)

  React.useEffect(() => {
    const node = host.current
    if (!node) return
    const mounted = mountAvatar(node, {
      definition: cat,
      color: BODY,
      eyeColor: EYE,
      depth: 6,
      label: "",
      reducedMotion: "system",
      ...lookFor(mood, "rest", "boop-0", size),
    })
    avatar.current = mounted
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
      mounted.destroy()
      avatar.current = null
    }
    // Mount once. Later pointer and mood changes go through update().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  React.useEffect(() => {
    avatar.current?.update({
      definition: cat,
      color: BODY,
      eyeColor: EYE,
      ...lookFor(mood, phase, boopKey, size),
    })
  }, [mood, phase, boopKey, size])

  const poke = React.useCallback(() => {
    const celebrate = size >= AURA_MIN
    setBoopKey(`${celebrate ? "aura" : "boop"}-${Date.now()}`)
    setPhase(celebrate ? "aura" : "boop")
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      setPhase(hovering.current ? "notice" : "rest")
    }, (celebrate ? AURA_S : BOOP_S) * 1000)
  }, [size])

  React.useEffect(() => {
    const node = host.current
    if (!node) return
    const parent = node.parentElement
    const control = parent && (parent.matches("a, button") || parent.getAttribute("role") === "button") ? parent : node
    const onEnter = () => {
      hovering.current = true
      setPhase((current) => (current === "boop" || current === "aura" ? current : "notice"))
    }
    const onLeave = () => {
      hovering.current = false
      setPhase((current) => (current === "boop" || current === "aura" ? current : "rest"))
    }
    const onDown = (event: Event) => {
      if (event instanceof KeyboardEvent && (event.repeat || (event.key !== "Enter" && event.key !== " "))) return
      poke()
    }
    control.addEventListener("pointerenter", onEnter)
    control.addEventListener("pointerleave", onLeave)
    control.addEventListener("pointerdown", onDown)
    if (control !== node) control.addEventListener("keydown", onDown)
    return () => {
      control.removeEventListener("pointerenter", onEnter)
      control.removeEventListener("pointerleave", onLeave)
      control.removeEventListener("pointerdown", onDown)
      control.removeEventListener("keydown", onDown)
    }
  }, [poke])

  return <div ref={host} className={cn("relative block shrink-0", className)} style={{ width: size, height: size }} />
}
