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

/** Same limits as agent_dispatch. The database checks them again; these give a clear 400 early. */
const id = z.uuid()
const isoDate = z.iso.datetime({ offset: true })
const optionalText = (max: number) => z.string().trim().max(max).optional()

export const applicationMove = z.object({
  application_id: id,
  stage_id: id,
})

export const claimEvidence = z.object({
  kind: z.enum(["confirmation_email", "confirmation_page", "ats_portal", "other"]),
  observed_at: isoDate,
  source: z.string().trim().min(1).max(500),
  reference: optionalText(200),
  summary: z.string().trim().min(1).max(500),
})

export const appliedClaim = z
  .object({
    opportunity_id: id.optional(),
    url: z.string().trim().max(2048).optional(),
    applied_at: isoDate.refine((value) => Date.parse(value) <= Date.now() + 5 * 60_000, "applied_at is in the future"),
    evidence: claimEvidence,
  })
  .refine((value) => Boolean(value.opportunity_id) !== Boolean(value.url), "Send opportunity_id or url, not both.")

export const taskCreate = z
  .object({
    title: z.string().trim().min(1).max(300),
    kind: z.enum(["todo", "follow_up", "prep", "deadline"]).optional(),
    application_id: id.optional(),
    due_at: isoDate.optional(),
    all_day: z.boolean().optional(),
  })
  .refine((value) => !value.all_day || Boolean(value.due_at), "all_day needs due_at.")

export const taskComplete = z.object({ task_id: id })

export const contactCreate = z.object({
  full_name: z.string().trim().min(1).max(200),
  role: optionalText(200),
  company: optionalText(200),
  email: z.email().max(320).optional(),
  phone: optionalText(50),
  linkedin_url: z.url({ protocol: /^https?$/ }).max(2048).optional(),
  relationship: optionalText(100),
})

const nullable = <T extends z.ZodType>(schema: T) => schema.nullable().optional()

export const contactUpdate = z
  .object({
    contact_id: id,
    role: nullable(z.string().trim().max(200)),
    company: nullable(z.string().trim().max(200)),
    email: nullable(z.email().max(320)),
    phone: nullable(z.string().trim().max(50)),
    linkedin_url: nullable(z.url({ protocol: /^https?$/ }).max(2048)),
    relationship: nullable(z.string().trim().max(100)),
    last_contacted_at: nullable(isoDate),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 1, "Send at least one field to change.")

export type ApplicationMove = z.infer<typeof applicationMove>
export type AppliedClaim = z.infer<typeof appliedClaim>
export type TaskCreate = z.infer<typeof taskCreate>
export type TaskComplete = z.infer<typeof taskComplete>
export type ContactCreate = z.infer<typeof contactCreate>
export type ContactUpdate = z.infer<typeof contactUpdate>
