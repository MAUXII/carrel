import { describe, expect, it } from "vitest"
import { AGENT_TOKEN_PATTERN, canonicalJson, hashAgentToken, isAgentScope, newAgentToken, requestHash } from "./agent"

describe("agent tokens", () => {
  it("issues a 43-character token and a 32-byte hash", () => {
    const { token, hash, prefix } = newAgentToken()
    expect(token).toMatch(AGENT_TOKEN_PATTERN)
    expect(hash).toHaveLength(64)
    expect(prefix).toBe(token.slice(0, 8))
    expect(hashAgentToken(token)).toBe(hash)
  })

  it("rejects scopes that are not on the list", () => {
    expect(isAgentScope("opportunities:write")).toBe(true)
    expect(isAgentScope("opportunities:admin")).toBe(false)
  })
})

describe("request hash", () => {
  it("ignores key order", () => {
    expect(requestHash({ b: 1, a: "x" })).toBe(requestHash({ a: "x", b: 1 }))
    expect(canonicalJson({ b: null, a: ["z", { d: 1, c: 2 }] })).toBe('{"a":["z",{"c":2,"d":1}],"b":null}')
  })
})
