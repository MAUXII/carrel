export const PRIORITY: Record<number, { label: string; tone: "neutral" | "info" | "warning" | "error" }> = {
  0: { label: "No priority", tone: "neutral" },
  1: { label: "Low", tone: "neutral" },
  2: { label: "Medium", tone: "info" },
  3: { label: "High", tone: "warning" },
}

export const STAGE_KIND_LABEL: Record<string, string> = {
  active: "Open",
  applied: "Applied",
  interviewing: "Interviewing",
  offer: "Offer",
  closed_won: "Won",
  closed_lost: "Closed",
}

export const WORK_MODE_LABEL: Record<string, string> = { onsite: "On-site", hybrid: "Hybrid", remote: "Remote" }
