/**
 * Fixed, fictional data for the public demo (D-21). Every company and person is invented.
 * The demo is a frozen week, so it renders the same for everyone and never touches the database.
 */

export const DEMO_TODAY = "Monday, March 8"
export const DEMO_NAME = "Sam"
export const DEMO_TIME_ZONE = "America/Sao Paulo"

export type DemoStage = { id: string; name: string }
export type DemoCard = {
  id: string
  title: string
  company: string
  stage: string
  priority?: "High" | "Medium"
  appliedOn?: string
}
export type DemoInboxItem = {
  id: string
  title: string
  company: string
  source: "Added by you" | "Imported" | "From Scout"
  detail: string
  posting: string
}
export type DemoTask = { id: string; title: string; context: string; overdue?: boolean }
export type DemoEvent = { id: string; day: string; time: string; title: string; detail: string; kind: "Interview" | "Task" | "Deadline" }

export const stages: DemoStage[] = [
  { id: "interested", name: "Interested" },
  { id: "applied", name: "Applied" },
  { id: "interviewing", name: "Interviewing" },
  { id: "offer", name: "Offer" },
  { id: "closed", name: "Closed" },
]

export const cards: DemoCard[] = [
  { id: "c1", title: "Product Designer", company: "Fernhill Labs", stage: "interested", priority: "High" },
  { id: "c2", title: "UX Researcher", company: "Tidewell Health", stage: "interested" },
  { id: "c3", title: "Design Systems Lead", company: "Quillmark", stage: "applied", appliedOn: "Mar 2" },
  { id: "c4", title: "Senior Product Designer", company: "Harbor & Pine", stage: "applied", appliedOn: "Feb 26", priority: "Medium" },
  { id: "c5", title: "Product Designer, Payments", company: "Ostrander Freight", stage: "interviewing", appliedOn: "Feb 18", priority: "High" },
  { id: "c6", title: "Interaction Designer", company: "Lumen Atlas", stage: "interviewing", appliedOn: "Feb 12" },
  { id: "c7", title: "Visual Designer", company: "Brightwater Co.", stage: "closed", appliedOn: "Jan 30" },
]

export const inbox: DemoInboxItem[] = [
  {
    id: "i1",
    title: "Staff Product Designer",
    company: "Marlow Robotics",
    source: "From Scout",
    detail: "Remote · Deadline Mar 15",
    posting:
      "Marlow Robotics builds fleet software for warehouse robots.\n\nYou will lead design for the operator console, work with two engineering squads and run research with site managers.\n\nWe look for 7+ years in product design, strong systems thinking and comfort with dense data.",
  },
  {
    id: "i2",
    title: "Product Designer",
    company: "Cedar & Finch",
    source: "Added by you",
    detail: "Hybrid · Lisbon",
    posting: "Cedar & Finch is a small studio making booking tools for independent clinics.\n\nYou will own the mobile app end to end, from research to shipped screens.",
  },
  {
    id: "i3",
    title: "Senior UX Designer",
    company: "Northpeak Energy",
    source: "Imported",
    detail: "On site · São Paulo",
    posting: "Design tools that help field crews plan maintenance on solar farms.",
  },
]

export const tasks: DemoTask[] = [
  { id: "t1", title: "Send portfolio link to Ostrander Freight", context: "Product Designer, Payments", overdue: true },
  { id: "t2", title: "Prepare case study for the Lumen Atlas panel", context: "Interaction Designer" },
  { id: "t3", title: "Follow up with Quillmark recruiter", context: "Design Systems Lead" },
]

export const events: DemoEvent[] = [
  { id: "e1", day: "Mon, Mar 8", time: "Today", title: "Follow up with Quillmark recruiter", detail: "Design Systems Lead", kind: "Task" },
  { id: "e2", day: "Tue, Mar 9", time: "10:00", title: "Portfolio review", detail: "Lumen Atlas · Interaction Designer · with Priya Raman", kind: "Interview" },
  { id: "e3", day: "Thu, Mar 11", time: "15:30", title: "Hiring manager call", detail: "Ostrander Freight · Product Designer, Payments", kind: "Interview" },
  { id: "e4", day: "Mon, Mar 15", time: "All day", title: "Application deadline", detail: "Marlow Robotics · Staff Product Designer", kind: "Deadline" },
]
