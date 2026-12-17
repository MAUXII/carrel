import { llmsTxt } from "@/features/agents/guide"
import { env } from "@/lib/env"

export function GET() {
  return new Response(llmsTxt(env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")), {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" },
  })
}
