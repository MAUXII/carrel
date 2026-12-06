"use client"

import * as React from "react"
import { cn } from "cn"
import { Avatar as A } from "radix-ui"

/** Avatar — round, fallback initials on opacity-8. Sizes 24/32/40. */
const sizes = { sm: "size-6 text-xxs", md: "size-8 text-xs", lg: "size-10 text-sm" } as const

function Avatar({ className, size = "md", ...props }: React.ComponentProps<typeof A.Root> & { size?: keyof typeof sizes }) {
  return <A.Root className={cn("relative inline-flex shrink-0 overflow-hidden rounded-full", sizes[size], className)} {...props} />
}
function AvatarImage(props: React.ComponentProps<typeof A.Image>) {
  return <A.Image className="size-full object-cover" {...props} />
}
function AvatarFallback({ className, ...props }: React.ComponentProps<typeof A.Fallback>) {
  return <A.Fallback className={cn("grid size-full place-content-center bg-[var(--opacity-8)] font-medium text-[var(--text-secondary-alpha)]", className)} {...props} />
}

export { Avatar, AvatarImage, AvatarFallback }
