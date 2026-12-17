"use client"

import * as React from "react"
import { cn } from "cn"

/**
 * Horizontal scroller for the Pipeline board.
 * - From md up each column is capped to the window height below the board's top edge and scrolls
 *   on its own, so the horizontal scrollbar never ends up below the fold. Columns read the
 *   `--board-top` variable this component sets.
 * - Edges fade when more columns hide that way.
 * - Mouse users can drag the empty board background to pan (cards, buttons and links keep their own drag).
 * - On phones columns snap one by one.
 */
export function BoardScroller({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null)
  const [edges, setEdges] = React.useState({ start: false, end: false })
  const [panning, setPanning] = React.useState(false)

  React.useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      const max = el.scrollWidth - el.clientWidth
      setEdges({ start: el.scrollLeft > 2, end: el.scrollLeft < max - 2 })
      el.style.setProperty("--board-top", `${el.getBoundingClientRect().top + window.scrollY}px`)
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    if (el.firstElementChild) ro.observe(el.firstElementChild)
    el.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    return () => {
      ro.disconnect()
      el.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
    }
  }, [])

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    const el = ref.current
    if (!el || e.pointerType !== "mouse" || e.button !== 0) return
    if ((e.target as HTMLElement).closest("button, a, input, textarea, [role=menu], [data-card]")) return
    const startX = e.clientX
    const startLeft = el.scrollLeft
    let moved = false
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - startX
      if (!moved && Math.abs(dx) < 4) return
      if (!moved) {
        moved = true
        setPanning(true)
      }
      el.scrollLeft = startLeft - dx
    }
    const up = () => {
      setPanning(false)
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", up)
      window.removeEventListener("pointercancel", up)
    }
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", up)
    window.addEventListener("pointercancel", up)
  }

  return (
    <div
      ref={ref}
      role="region"
      aria-label={label}
      tabIndex={0}
      onPointerDown={onPointerDown}
      data-fade-start={edges.start || undefined}
      data-fade-end={edges.end || undefined}
      className={cn(
        "board-scroller -mx-5 overflow-x-auto overscroll-x-contain px-5 pb-3 outline-offset-[-2px] focus-visible:outline-2 focus-visible:outline-[var(--text-primary)] md:-mx-8 md:px-8",
        "max-md:snap-x max-md:snap-mandatory max-md:scroll-px-5",
        panning ? "cursor-grabbing select-none" : "md:cursor-grab [&_[data-card]]:cursor-auto",
        className
      )}
    >
      {children}
    </div>
  )
}
