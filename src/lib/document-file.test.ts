import { describe, expect, it } from "vitest"
import { mimeFor } from "./document-file"

describe("mimeFor", () => {
  it("accepts an allowed type and ignores a charset parameter", () => {
    expect(mimeFor("resume.pdf", "application/pdf")).toBe("application/pdf")
    expect(mimeFor("notes.txt", "text/plain;charset=UTF-8")).toBe("text/plain")
  })

  it("falls back to the extension when the browser omits the type", () => {
    expect(mimeFor("letter.docx", "")).toBe("application/vnd.openxmlformats-officedocument.wordprocessingml.document")
  })

  it("rejects a type outside the allow list", () => {
    expect(mimeFor("photo.png", "image/png")).toBeNull()
  })
})