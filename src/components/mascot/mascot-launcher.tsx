"use client"

import * as React from "react"
import { BookOpen, Bot, EyeOff, FileJson, Keyboard, Plus } from "lucide-react"
import { toast } from "sonner"
import { Mascot } from "./mascot"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

/**
 * Floating mascot launcher (prototype). 40px button (44px on touch) that opens a quick menu.
 * Surface = Luma menu (translucent bg, 16px blur, shadow-md, squircle).
 * Honest by design: every action is conventional software (no "Ask AI").
 * Actions are stubs in Phase 01; they toast instead of navigating.
 */
export function MascotLauncher() {
  const [open, setOpen] = React.useState(false)
  const [hidden, setHidden] = React.useState(false)
  const stub = (label: string) => () => toast(label, { description: "Prototype — wired in a later phase." })

  if (hidden) return null

  return (
    <div className="fixed right-5 bottom-5 z-40">
      <DropdownMenu modal={false} open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger
          aria-label="Open quick menu"
          className="squircle grid size-10 place-content-center rounded-[var(--r)] bg-[var(--bg-menu)] shadow-md backdrop-blur-[16px] transition-transform duration-300 ease-bounce pointer-coarse:size-11 hover:-translate-y-0.5 data-[state=open]:scale-95"
        >
          <Mascot size={30} />
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="end" className="w-64">
          <DropdownMenuLabel>Quick actions</DropdownMenuLabel>
          <DropdownMenuItem onSelect={stub("Quick add opportunity")}>
            <Plus /> Add opportunity <DropdownMenuShortcut>N</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={stub("Import JSON")}>
            <FileJson /> Import JSON
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={stub("Connect an assistant")}>
            <Bot /> Connect your assistant
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={stub("Keyboard shortcuts")}>
            <Keyboard /> Keyboard shortcuts <DropdownMenuShortcut>?</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={stub("Help & docs")}>
            <BookOpen /> Help & docs
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setHidden(true)}>
            <EyeOff /> Hide mascot
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
