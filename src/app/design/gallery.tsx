"use client"

import * as React from "react"
import { useTheme } from "next-themes"
import { toast } from "sonner"
import {
  ArrowRight,
  Briefcase,
  Calendar,
  ChevronDown,
  Columns3,
  Copy,
  List,
  Monitor,
  Moon,
  MoreHorizontal,
  Plus,
  Sun,
  Trash2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Field } from "@/components/ui/field"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Card, CardDescription, CardTitle } from "@/components/ui/card"
import { Kbd } from "@/components/ui/kbd"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { SegmentedControl } from "@/components/ui/segmented-control"
import { Select } from "@/components/ui/select"
import { DatePicker } from "@/components/ui/date-picker"
import { TimeField } from "@/components/ui/time-field"
import { FileField } from "@/components/ui/file-field"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

function Section({ id, title, spec, children }: { id: string; title: string; spec?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-5">
      <div className="flex items-baseline justify-between gap-4 border-b border-[var(--divider)] pb-4">
        <h2 id={id} className="text-xl font-semibold">
          {title}
        </h2>
        {spec ? <span className="text-sm text-[var(--text-muted)]">Luma: {spec}</span> : null}
      </div>
      {children}
    </section>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 items-center gap-3 md:grid-cols-[8rem_1fr]">
      <span className="text-sm text-[var(--text-muted)]">{label}</span>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  )
}

const shadows = ["xs", "sm", "md", "lg", "xl", "modal"] as const
const swatches = [
  ["Brand (Walnut)", "--brand"],
  ["Text primary", "--text-primary"],
  ["Text secondary α", "--text-secondary-alpha"],
  ["Text tertiary α", "--text-tertiary-alpha"],
  ["Surface", "--bg-primary"],
  ["Surface 2", "--bg-secondary"],
  ["Surface 3", "--bg-tertiary"],
  ["Divider", "--divider"],
  ["Success", "--success"],
  ["Warning", "--warning"],
  ["Error", "--error"],
  ["Info", "--info"],
] as const

export function DesignGallery() {
  const { theme = "system", setTheme } = useTheme()
  const mounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  )
  const [view, setView] = React.useState<"board" | "list">("board")
  const [range, setRange] = React.useState<"agenda" | "week" | "month">("week")
  const [remote, setRemote] = React.useState(true)

  return (
    <main className="mx-auto flex w-full max-w-[60rem] flex-col gap-14 px-5 py-10 md:px-8 md:py-14">
      <header className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-[var(--text-muted)]">Carrel · Phase 01</p>
          <h1 className="text-3xl font-semibold">Design system</h1>
          <p className="max-w-[36rem] text-md text-[var(--text-secondary-alpha)]">
            Primitives adapted to Luma Style Guide component specifications. Accent: walnut, used
            sparingly for links, the selected-nav marker, today and one brand action per view.
            The mascot is amber.
          </p>
        </div>
        {mounted ? (
          <SegmentedControl
            label="Theme"
            size="sm"
            value={theme as "light" | "dark" | "system"}
            onValueChange={setTheme}
            options={[
              { value: "light", label: "Light", icon: <Sun /> },
              { value: "dark", label: "Dark", icon: <Moon /> },
              { value: "system", label: "System", icon: <Monitor /> },
            ]}
          />
        ) : (
          <div className="h-[35px] w-[220px]" />
        )}
      </header>

      <Section id="type" title="Typography" spec="/style-guide/text">
        <div className="flex flex-col gap-3">
          <p className="text-3xl font-semibold">Page title 32/38 · 600</p>
          <p className="text-2xl font-semibold">Section heading 24/29 · 600</p>
          <p className="text-xl font-semibold">Section title 20 · 600</p>
          <p className="text-lg font-medium">Small section title 18 · 500</p>
          <p className="text-md">Body 16/24 · 400 — Senior Product Designer at Northwind, remote, interview Thursday.</p>
          <p className="text-sm text-[var(--text-secondary-alpha)]">Secondary 14/21 · 400 — Applied 3 days ago</p>
          <p className="text-md">
            Inline link —{" "}
            <a href="#type" className="text-[var(--link)] underline-offset-4 hover:underline">
              view original job description
            </a>
          </p>
          <p className="text-xs text-[var(--text-secondary-alpha)]">Caption 13 · 400 — Synced from ICS feed</p>
        </div>
      </Section>

      <Section id="color" title="Color" spec="/style-guide/color">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {swatches.map(([name, token]) => (
            <div key={token} className="flex items-center gap-3">
              <span
                className="squircle size-10 shrink-0 rounded-[var(--r)] border border-[var(--divider)]"
                style={{ background: `var(${token})` }}
              />
              <span className="flex flex-col">
                <span className="text-sm font-medium">{name}</span>
                <code className="text-xxs text-[var(--text-muted)]">{token}</code>
              </span>
            </div>
          ))}
        </div>
      </Section>

      <Section id="elevation" title="Elevation" spec="--shadow-* (exact multi-layer values)">
        <div className="grid grid-cols-2 gap-5 rounded-[var(--r-card)] bg-[var(--bg-secondary)] p-6 sm:grid-cols-3">
          {shadows.map((s) => (
            <div
              key={s}
              className="squircle grid h-20 place-content-center rounded-[var(--r-card)] bg-[var(--bg-primary)] text-sm text-[var(--text-secondary-alpha)]"
              style={{ boxShadow: `var(--shadow-${s})` }}
            >
              shadow-{s}
            </div>
          ))}
        </div>
      </Section>

      <Section id="buttons" title="Button" spec="/style-guide/button">
        <div className="flex flex-col gap-4">
          <Row label="Variants">
            <Button>Primary</Button>
            <Button variant="brand">
              <Plus /> Quick add
            </Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="light">Light</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="naked">Naked</Button>
            <Button variant="error">Delete</Button>
            <Button variant="link">Link</Button>
          </Row>
          <Row label="Sizes">
            <Button size="sm">Small</Button>
            <Button size="md">Medium</Button>
            <Button size="lg">Large</Button>
          </Row>
          <Row label="Icons">
            <Button>
              <Plus /> New application
            </Button>
            <Button variant="light">
              Open <ArrowRight />
            </Button>
            <Button variant="light" shape="icon" aria-label="More actions">
              <MoreHorizontal />
            </Button>
            <Button shape="round" size="sm">
              Round
            </Button>
          </Row>
          <Row label="Disabled">
            <Button disabled>Primary</Button>
            <Button variant="light" disabled>
              Light
            </Button>
          </Row>
        </div>
      </Section>

      <Section id="inputs" title="Input" spec="/style-guide/input">
        <div className="grid gap-5 md:grid-cols-2">
          <Field label="Job title" htmlFor="f-title">
            <Input id="f-title" placeholder="Senior Product Designer" />
          </Field>
          <Field label="Company website" htmlFor="f-web" error="Enter a valid URL.">
            <Input id="f-web" defaultValue="northwind" />
          </Field>
          <Field label="Salary (annual)" htmlFor="f-sal" description="Stored privately. Never shared with agents by default.">
            <Input id="f-sal" inputMode="numeric" placeholder="120,000" />
          </Field>
          <Field label="Location" htmlFor="f-dis">
            <Input id="f-dis" disabled value="Remote" readOnly />
          </Field>
          <Field label="Notes" htmlFor="f-notes" className="md:col-span-2">
            <Textarea id="f-notes" placeholder="What stood out in the job description?" />
          </Field>
          <div className="flex flex-wrap items-center gap-3 md:col-span-2">
            <Input size="sm" aria-label="Small input" placeholder="Small" className="max-w-40" />
            <Input aria-label="Medium input" placeholder="Medium" className="max-w-48" />
            <Input size="lg" aria-label="Large input" placeholder="Large" className="max-w-56" />
          </div>
        </div>
      </Section>

      <Section id="controls" title="Selection controls" spec="/style-guide/input, /style-guide/controls">
        <div className="grid gap-8 md:grid-cols-3">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <Checkbox id="c1" defaultChecked />
              <Label htmlFor="c1" className="text-md font-normal text-[var(--text-primary)]">Follow up in 5 days</Label>
            </div>
            <div className="flex items-center gap-3">
              <Checkbox id="c2" />
              <Label htmlFor="c2" className="text-md font-normal text-[var(--text-primary)]">Add to calendar feed</Label>
            </div>
            <div className="flex items-center gap-3">
              <Checkbox id="c3" disabled />
              <Label htmlFor="c3" className="text-md font-normal text-[var(--text-primary)]">Disabled</Label>
            </div>
          </div>
          <RadioGroup defaultValue="hybrid" aria-label="Work mode">
            {["onsite", "hybrid", "remote"].map((v) => (
              <div key={v} className="flex items-center gap-3">
                <RadioGroupItem value={v} id={`r-${v}`} />
                <Label htmlFor={`r-${v}`} className="text-md font-normal capitalize text-[var(--text-primary)]">
                  {v}
                </Label>
              </div>
            ))}
          </RadioGroup>
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="s1" className="text-md font-normal text-[var(--text-primary)]">Remote only</Label>
              <Switch id="s1" checked={remote} onCheckedChange={setRemote} />
            </div>
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="s2" className="text-md font-normal text-[var(--text-primary)]">Small</Label>
              <Switch id="s2" size="sm" defaultChecked />
            </div>
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="s3" className="text-md font-normal text-[var(--text-primary)]">Disabled</Label>
              <Switch id="s3" disabled />
            </div>
          </div>
        </div>
      </Section>

      <Section id="pickers" title="Select, date, time, file" spec="lux-input trigger + lux-menu popup (replaces native controls)">
        <PickerDemo />
      </Section>

      <Section id="segmented" title="Segmented control · gooey" spec="Button Switcher (/style-guide/controls)">
        <div className="flex flex-col gap-4">
          <Row label="Medium">
            <SegmentedControl
              label="Pipeline view"
              value={view}
              onValueChange={setView}
              options={[
                { value: "board", label: "Board", icon: <Columns3 /> },
                { value: "list", label: "List", icon: <List /> },
              ]}
            />
          </Row>
          <Row label="Three options">
            <SegmentedControl
              label="Calendar range"
              value={range}
              onValueChange={setRange}
              options={[
                { value: "agenda", label: "Agenda" },
                { value: "week", label: "Week" },
                { value: "month", label: "Month" },
              ]}
            />
          </Row>
          <Row label="No goo">
            <SegmentedControl
              label="Calendar range without gooey effect"
              gooey={false}
              size="sm"
              value={range}
              onValueChange={setRange}
              options={[
                { value: "agenda", label: "Agenda" },
                { value: "week", label: "Week" },
                { value: "month", label: "Month" },
              ]}
            />
          </Row>
        </div>
      </Section>

      <Section id="pills" title="Pill" spec="/style-guide/text (Pill)">
        <div className="flex flex-wrap gap-2">
          <Badge>Interested</Badge>
          <Badge tone="info">Applied</Badge>
          <Badge tone="warning">Interviewing</Badge>
          <Badge tone="success">Offer</Badge>
          <Badge tone="error">Rejected</Badge>
          <Badge tone="info" variant="outline">Agent</Badge>
        </div>
      </Section>

      <Section id="surfaces" title="Card, menu, modal, tooltip, toast" spec="cards, lux-menu, lux-modal">
        <div className="grid gap-5 md:grid-cols-2">
          <Card className="flex flex-col gap-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <Avatar size="lg">
                  <AvatarFallback>NW</AvatarFallback>
                </Avatar>
                <div>
                  <CardTitle>Senior Product Designer</CardTitle>
                  <CardDescription>Northwind · Remote · $120–140k</CardDescription>
                </div>
              </div>
              <Badge tone="warning">Interviewing</Badge>
            </div>
            <div className="flex items-center gap-2 text-sm text-[var(--text-secondary-alpha)]">
              <Calendar className="size-4" /> Panel interview · Thu 14:00 (BRT)
            </div>
          </Card>

          <div className="flex flex-wrap items-start gap-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="light">
                  Actions <ChevronDown />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuLabel>Application</DropdownMenuLabel>
                <DropdownMenuItem>
                  <Briefcase /> Move to stage
                  <DropdownMenuShortcut>M</DropdownMenuShortcut>
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <Calendar /> Schedule interview
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <Copy /> Copy job link
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem tone="error">
                  <Trash2 /> Archive
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Dialog>
              <DialogTrigger asChild>
                <Button variant="light">Open modal</Button>
              </DialogTrigger>
              <DialogContent title="Mark as applied">
                <DialogDescription>
                  Confirm you submitted this application. The CRM never marks a job as applied without your
                  confirmation.
                </DialogDescription>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button variant="light">Cancel</Button>
                  </DialogClose>
                  <DialogClose asChild>
                    <Button>Confirm</Button>
                  </DialogClose>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="light">Hover me</Button>
              </TooltipTrigger>
              <TooltipContent>
                Command palette <Kbd className="ml-1 bg-white/20 text-current">⌘K</Kbd>
              </TooltipContent>
            </Tooltip>

            <Button variant="light" onClick={() => toast.success("Follow-up scheduled", { description: "Tue, 10 Dec · 09:00" })}>
              Show toast
            </Button>
          </div>
        </div>
      </Section>
    </main>
  )
}

const DEMO_ZONES = ["America/Sao_Paulo", "America/New_York", "America/Los_Angeles", "Europe/London", "Europe/Lisbon", "Europe/Berlin", "Asia/Tokyo", "Asia/Singapore", "Australia/Sydney", "Africa/Lagos", "Asia/Kolkata", "Pacific/Auckland", "UTC"]

function PickerDemo() {
  const [stage, setStage] = React.useState("interviewing")
  const [date, setDate] = React.useState("")
  return (
    <div className="grid max-w-[40rem] gap-4 sm:grid-cols-2">
      <Field label="Stage" htmlFor="demo-stage">
        <Select
          id="demo-stage"
          label="Stage"
          value={stage}
          onValueChange={setStage}
          options={[
            { value: "interested", label: "Interested" },
            { value: "applied", label: "Applied" },
            { value: "interviewing", label: "Interviewing" },
            { value: "offer", label: "Offer" },
          ]}
        />
      </Field>
      <Field label="Time zone (searchable)" htmlFor="demo-zone">
        <Select id="demo-zone" label="Time zone" defaultValue="America/Sao_Paulo" options={DEMO_ZONES.map((z) => ({ value: z, label: z.replaceAll("_", " ") }))} />
      </Field>
      <Field label="Due date" htmlFor="demo-date">
        <DatePicker id="demo-date" label="Due date" value={date} onValueChange={setDate} />
      </Field>
      <Field label="Start" htmlFor="demo-time">
        <TimeField id="demo-time" label="Start" defaultValue="10:00" />
      </Field>
      <Field label="Small" htmlFor="demo-small">
        <Select id="demo-small" size="sm" className="w-auto" label="Type" defaultValue="active" options={[{ value: "active", label: "Active" }, { value: "closed", label: "Closed" }]} />
      </Field>
      <Field label="Disabled" htmlFor="demo-disabled">
        <Select id="demo-disabled" disabled defaultValue="a" options={[{ value: "a", label: "Can't change" }]} />
      </Field>
      <div className="sm:col-span-2">
        <FileField id="demo-file" hint="PDF, Word, text or Markdown · up to 50 MB" />
      </div>
    </div>
  )
}
