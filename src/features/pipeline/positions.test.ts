import { describe, expect, it } from "vitest"
import { positionAt } from "./positions"

const list = [
  { id: "a", position: 1024 },
  { id: "b", position: 2048 },
  { id: "c", position: 3072 },
]

describe("positionAt", () => {
  it("places between neighbours", () => {
    expect(positionAt(list, 1, "x")).toBe(1536)
  })
  it("places first and last", () => {
    expect(positionAt(list, 0, "x")).toBe(0)
    expect(positionAt(list, 3, "x")).toBe(4096)
  })
  it("ignores the moving card itself", () => {
    // Moving "a" to the end of [a, b, c].
    expect(positionAt(list, 2, "a")).toBe(4096)
    // Moving "c" between a and b.
    expect(positionAt(list, 1, "c")).toBe(1536)
  })
  it("handles an empty column", () => {
    expect(positionAt([], 0, "x")).toBe(1024)
  })
})
