"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core"
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { useReducedMotion } from "motion/react"
import { cn } from "cn"
import { CalendarCheck, GripVertical, MoreHorizontal } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { BoardCard, Stage } from "@/server/services/pipeline"
import { moveCard } from "./actions"
import { AppliedDialog, type AppliedRequest } from "./applied-dialog"
import { BoardScroller } from "./board-scroller"
import { PRIORITY } from "./labels"
import { positionAt, toColumns, type Columns } from "./positions"

type PendingApply = AppliedRequest & { stageId: string; position: number; snapshot: Columns }

export function Board({ stages, cards, todayKey }: { stages: Stage[]; cards: BoardCard[]; todayKey: string }) {
  const [columns, setColumns] = React.useState<Columns>(() => toColumns(stages, cards))
  const [activeId, setActiveId] = React.useState<string | null>(null)
  const [pending, setPending] = React.useState<PendingApply | null>(null)
  const snapshot = React.useRef<Columns | null>(null)
  const reduceMotion = useReducedMotion()
  // Stable id so dnd-kit's aria-describedby matches between server and client.
  const dndId = React.useId()

  // Server data wins whenever it changes (after revalidation or filtering).
  const [source, setSource] = React.useState({ stages, cards })
  if (source.stages !== stages || source.cards !== cards) {
    setSource({ stages, cards })
    setColumns(toColumns(stages, cards))
  }

  const stageById = React.useMemo(() => new Map(stages.map((s) => [s.id, s])), [stages])
  const cardById = React.useMemo(() => new Map(Object.values(columns).flat().map((c) => [c.id, c])), [columns])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  function containerOf(id: UniqueIdentifier): string | null {
    const key = String(id)
    if (key in columns) return key
    return Object.keys(columns).find((s) => columns[s].some((c) => c.id === key)) ?? null
  }

  const titleOf = (id: UniqueIdentifier) => cardById.get(String(id))?.opportunity.title ?? "card"
  const nameOf = (id: UniqueIdentifier | undefined) => {
    if (id == null) return "nowhere"
    const s = containerOf(id)
    return s ? (stageById.get(s)?.name ?? "a stage") : "a stage"
  }
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${titleOf(active.id)} in ${nameOf(active.id)}.`,
    onDragOver: ({ active, over }) => (over ? `${titleOf(active.id)} is over ${nameOf(over.id)}.` : `${titleOf(active.id)} is not over a stage.`),
    onDragEnd: ({ active, over }) => (over ? `Dropped ${titleOf(active.id)} in ${nameOf(over.id)}.` : `${titleOf(active.id)} was dropped back.`),
    onDragCancel: ({ active }) => `Moving ${titleOf(active.id)} was cancelled.`,
  }

  function onDragStart(e: DragStartEvent) {
    setActiveId(String(e.active.id))
    snapshot.current = columns
  }

  function onDragOver({ active, over }: DragOverEvent) {
    if (!over) return
    const from = containerOf(active.id)
    const to = containerOf(over.id)
    if (!from || !to || from === to) return
    setColumns((cols) => {
      const card = cols[from].find((c) => c.id === active.id)
      if (!card) return cols
      const target = cols[to]
      const overIndex = target.findIndex((c) => c.id === over.id)
      const index = overIndex >= 0 ? overIndex : target.length
      return {
        ...cols,
        [from]: cols[from].filter((c) => c.id !== active.id),
        [to]: [...target.slice(0, index), { ...card, stage_id: to }, ...target.slice(index)],
      }
    })
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    setActiveId(null)
    const before = snapshot.current
    snapshot.current = null
    if (!over || !before) {
      if (before) setColumns(before)
      return
    }
    const id = String(active.id)
    const to = containerOf(over.id)
    if (!to) return setColumns(before)
    let list = columns[to]
    const oldIndex = list.findIndex((c) => c.id === id)
    const overIndex = list.findIndex((c) => c.id === over.id)
    if (oldIndex >= 0 && overIndex >= 0 && oldIndex !== overIndex) list = arrayMove(list, oldIndex, overIndex)
    const index = list.findIndex((c) => c.id === id)
    const original = Object.values(before).flat().find((c) => c.id === id)
    if (!original) return
    if (original.stage_id === to && before[to].findIndex((c) => c.id === id) === index) return setColumns(before)
    const position = positionAt(list, index, id)
    setColumns((cols) => ({ ...cols, [to]: list.map((c) => (c.id === id ? { ...c, position, stage_id: to } : c)) }))
    void persist(original, to, position, before)
  }

  /** Every move goes through here: drag and drop and the "Move to" menu. */
  async function persist(card: BoardCard, stageId: string, position: number, before: Columns) {
    const stage = stageById.get(stageId)
    if (!stage) return
    if (stage.kind === "applied" && !card.applied_at && card.stage_id !== stageId) {
      // Not confirmed yet: undo the visual move and ask.
      setColumns(before)
      setPending({ applicationId: card.id, title: card.opportunity.title, stageName: stage.name, stageId, position, snapshot: before })
      return
    }
    const r = await moveCard({ id: card.id, stageId, position, appliedOn: null })
    if (!r.ok) {
      setColumns(before)
      toast.error(r.error)
    } else if (card.stage_id !== stageId) {
      toast.success(`Moved to ${stage.name}`)
    }
  }

  function moveTo(card: BoardCard, stageId: string) {
    const list = columns[stageId] ?? []
    const position = positionAt(list, list.filter((c) => c.id !== card.id).length, card.id)
    const before = columns
    setColumns((cols) => ({
      ...cols,
      [card.stage_id]: cols[card.stage_id].filter((c) => c.id !== card.id),
      [stageId]: [...cols[stageId].filter((c) => c.id !== card.id), { ...card, stage_id: stageId, position }],
    }))
    void persist(card, stageId, position, before)
    // Keep keyboard focus on the moved card.
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-card-menu="${card.id}"]`)?.focus())
  }

  const active = activeId ? cardById.get(activeId) : null

  return (
    <>
      <DndContext
        id={dndId}
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={() => {
          setActiveId(null)
          if (snapshot.current) setColumns(snapshot.current)
          snapshot.current = null
        }}
        accessibility={{
          announcements,
          screenReaderInstructions: {
            draggable:
              "To move a card, press Space or Enter on its handle. Use the arrow keys to move it between stages, Space or Enter to drop, Escape to cancel. Or use the card's Move to menu.",
          },
        }}
      >
        <BoardScroller label="Pipeline board">
          <ol className="flex w-max items-start gap-3 max-md:min-h-[50vh]" aria-label="Pipeline stages">
            {stages.map((stage) => (
              <Column key={stage.id} stage={stage} cards={columns[stage.id] ?? []} stages={stages} onMove={moveTo} />
            ))}
          </ol>
        </BoardScroller>
        <DragOverlay dropAnimation={reduceMotion ? null : undefined}>
          {active ? <CardBody card={active} overlay /> : null}
        </DragOverlay>
      </DndContext>
      <AppliedDialog
        request={pending}
        todayKey={todayKey}
        onClose={() => setPending(null)}
        onConfirm={async (appliedOn) => {
          if (!pending) return "Nothing to confirm."
          const r = await moveCard({ id: pending.applicationId, stageId: pending.stageId, position: pending.position, appliedOn })
          if (!r.ok) return r.error
          setColumns((cols) => {
            const card = Object.values(cols).flat().find((c) => c.id === pending.applicationId)
            if (!card) return cols
            const moved = { ...card, stage_id: pending.stageId, position: pending.position, applied_at: appliedOn }
            const next: Columns = {}
            for (const [k, v] of Object.entries(cols)) next[k] = v.filter((c) => c.id !== card.id)
            next[pending.stageId] = [...next[pending.stageId], moved].sort((a, b) => a.position - b.position)
            return next
          })
          return null
        }}
      />
    </>
  )
}

function Column({
  stage,
  cards,
  stages,
  onMove,
}: {
  stage: Stage
  cards: BoardCard[]
  stages: Stage[]
  onMove: (card: BoardCard, stageId: string) => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.id })
  const headingId = `stage-${stage.id}`
  return (
    <li className="flex w-[17rem] shrink-0 flex-col gap-2 max-md:w-[min(17rem,calc(100vw-4rem))] max-md:snap-start" aria-labelledby={headingId}>
      <div className="flex h-8 items-center justify-between px-1">
        <h2 id={headingId} className="truncate text-md font-semibold">
          {stage.name}
        </h2>
        <span className="text-sm text-[var(--text-muted)] tabular-nums" aria-label={`${cards.length} applications`}>
          {cards.length}
        </span>
      </div>
      <SortableContext id={stage.id} items={cards.map((c) => c.id)} strategy={verticalListSortingStrategy}>
        <ul
          ref={setNodeRef}
          className={cn(
            "squircle flex min-h-24 flex-col gap-2 overflow-y-auto overscroll-y-contain rounded-[var(--r-card)] bg-[var(--opacity-4)] p-2 transition-colors duration-200 md:max-h-[max(16rem,calc(100dvh-var(--board-top,16rem)-5rem))]",
            isOver && "bg-[var(--opacity-8)]",
          )}
        >
          {cards.map((card) => (
            <SortableCard key={card.id} card={card} stages={stages} onMove={onMove} />
          ))}
          {cards.length === 0 ? <li className="px-2 py-6 text-center text-sm text-[var(--text-muted)]">No applications</li> : null}
        </ul>
      </SortableContext>
    </li>
  )
}

function SortableCard({ card, stages, onMove }: { card: BoardCard; stages: Stage[]; onMove: (card: BoardCard, stageId: string) => void }) {
  const reduceMotion = useReducedMotion()
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
    // Cards jump into place instead of sliding when the user prefers reduced motion.
    transition: reduceMotion ? null : undefined,
  })
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(isDragging && "opacity-40")}
      data-card={card.id}
    >
      <CardBody
        card={card}
        handle={
          <button
            ref={setActivatorNodeRef}
            type="button"
            {...attributes}
            {...listeners}
            aria-label={`Drag ${card.opportunity.title}`}
            className="grid size-7 shrink-0 cursor-grab touch-none place-content-center rounded-[0.375rem] text-[var(--text-tertiary-alpha)] outline-offset-1 hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--text-primary)] active:cursor-grabbing"
          >
            <GripVertical className="size-4" aria-hidden="true" />
          </button>
        }
        menu={
          <DropdownMenu>
            <DropdownMenuTrigger
              data-card-menu={card.id}
              aria-label={`Move ${card.opportunity.title} to another stage`}
              className="grid size-7 shrink-0 place-content-center rounded-[0.375rem] text-[var(--text-tertiary-alpha)] outline-offset-1 hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--text-primary)]"
            >
              <MoreHorizontal className="size-4" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Move to</DropdownMenuLabel>
              {stages.map((s) => (
                <DropdownMenuItem key={s.id} disabled={s.id === card.stage_id} onSelect={() => onMove(card, s.id)}>
                  {s.name}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href={`/pipeline/${card.id}`}>Open</Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />
    </li>
  )
}

function CardBody({ card, handle, menu, overlay }: { card: BoardCard; handle?: React.ReactNode; menu?: React.ReactNode; overlay?: boolean }) {
  const o = card.opportunity
  const priority = PRIORITY[card.priority]
  return (
    <div
      className={cn(
        "squircle flex items-start gap-1 rounded-[var(--r)] border border-[var(--border-card)] bg-[var(--bg-card)] py-2 pr-1 pl-1 shadow-xs",
        overlay && "rotate-1 shadow-md",
      )}
    >
      {handle ?? <span className="grid size-7 shrink-0 place-content-center text-[var(--text-tertiary-alpha)]"><GripVertical className="size-4" aria-hidden="true" /></span>}
      <div className="flex min-w-0 flex-1 flex-col gap-1 py-0.5">
        {overlay ? (
          <span className="text-md leading-snug font-medium">{o.title}</span>
        ) : (
          <Link href={`/pipeline/${card.id}`} className="text-md leading-snug font-medium underline-offset-4 hover:underline">
            {o.title}
          </Link>
        )}
        {o.company ? <span className="truncate text-sm text-[var(--text-muted)]">{o.company.name}</span> : null}
        {card.priority > 0 || card.applied_at ? (
          <span className="flex flex-wrap gap-1 pt-0.5">
            {card.priority > 0 ? <Badge tone={priority.tone}>{priority.label}</Badge> : null}
            {card.applied_at ? (
              <Badge tone="success">
                <CalendarCheck aria-hidden="true" />
                Applied
              </Badge>
            ) : null}
          </span>
        ) : null}
      </div>
      {menu}
    </div>
  )
}
