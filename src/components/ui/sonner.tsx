"use client"

import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

/** Toast — not measured in the Luma guide. Derived from the menu surface: translucent bg, blur, shadow-md, 8px radius. */
function Toaster(props: ToasterProps) {
  const { resolvedTheme = "light" } = useTheme()
  return (
    <Sonner
      theme={resolvedTheme as ToasterProps["theme"]}
      icons={{
        success: <CircleCheckIcon className="size-4 text-[var(--success)]" />,
        info: <InfoIcon className="size-4 text-[var(--info)]" />,
        warning: <TriangleAlertIcon className="size-4 text-[var(--warning)]" />,
        error: <OctagonXIcon className="size-4 text-[var(--error)]" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      toastOptions={{
        classNames: {
          toast:
            "!rounded-[0.5rem] !border !border-[var(--opacity-4)] !bg-[var(--bg-menu)] !text-[var(--text-primary)] !shadow-md backdrop-blur-[16px] !text-sm !font-sans",
          description: "!text-[var(--text-secondary-alpha)]",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
