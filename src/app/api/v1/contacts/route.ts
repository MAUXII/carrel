import { contactCreate } from "@/features/agents/schema"
import { agentRead, agentWrite } from "@/server/agent-http"

/** People in the workspace. Email, phone, links and notes stay out. */
export async function GET(request: Request) {
  return agentRead(request, "contacts.list")
}

/** An assistant adds a person. The same email returns the existing contact. */
export async function POST(request: Request) {
  return agentWrite(request, "contact.create", contactCreate)
}
