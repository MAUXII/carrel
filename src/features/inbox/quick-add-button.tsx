"use client"

import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useQuickAdd } from "./quick-add"

export function QuickAddButton({ variant = "primary" }: { variant?: "primary" | "light" }) {
  const quickAdd = useQuickAdd()
  return (
    <Button variant={variant} onClick={quickAdd.open}>
      <Plus /> Add opportunity
    </Button>
  )
}
