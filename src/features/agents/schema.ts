import { z } from "zod"

export const opportunitySubmission = z.object({
  title: z.string().trim().min(1).max(300),
  url: z.string().trim().max(2048).optional(),
  company: z.string().trim().max(200).optional(),
  location: z.string().trim().max(200).optional(),
  work_mode: z.enum(["onsite", "hybrid", "remote"]).optional(),
  description: z.string().trim().max(200_000).optional(),
})

export type OpportunitySubmission = z.infer<typeof opportunitySubmission>
