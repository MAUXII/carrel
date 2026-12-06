import { describe, expect, it } from "vitest"
import { validateAvatar } from "open-bot-avatar"
import { cat } from "./cat"
import { computePose } from "open-bot-avatar"
import { BOOP_S, asleep, boop, boopShape, celebrate, interview, offer, stillContext } from "./poses"

describe("cat avatar", () => {
  it("matches the open-bot-avatar contract", () => {
    expect(validateAvatar(cat).ok).toBe(true)
  })
})

describe("boop", () => {
  it("crouches, hops once, then lands", () => {
    const crouch = boopShape(0.08)
    expect(crouch.sy).toBeLessThan(1)
    expect(crouch.sx).toBeGreaterThan(1)

    const air = boopShape(0.3)
    expect(air.lift).toBeLessThan(0)
    expect(air.arc).toBeGreaterThan(0.5)

    const landed = boopShape(BOOP_S)
    expect(Math.abs(landed.lift)).toBeLessThan(0.05)
    expect(landed.arc).toBe(0)
  })

  it("holds still when motion is reduced", () => {
    const pose = boop.pose(stillContext(0.3, true))
    expect(pose.lift).toBe(0)
    expect(pose.eyes).toEqual({ arc: 0.35, slit: 0 })
  })
})

describe("mood poses", () => {
  it("sits taller for an interview and smiles once for an offer", () => {
    const sitting = interview.pose(stillContext(1))
    expect(sitting.lift).toBeLessThan(0)

    const celebrating = offer.pose(stillContext(0.35))
    expect(celebrating.lift).toBeLessThan(0)
    expect(celebrating.eyes).toMatchObject({ arc: 1 })

    const after = offer.pose(stillContext(2))
    expect(after.lift).toBe(0)
    expect(after.eyes).toEqual({ arc: 1, slit: 0 })
  })

  it("puts the ribbon cage up at the start of a celebration", () => {
    const spinning = computePose({
      seed: 1,
      time: 0.8,
      state: celebrate,
      mood: "happy",
      stateAge: 0.8,
      reducedMotion: false,
    })
    expect(spinning.ribbons).toBeGreaterThan(0.5)
    expect(spinning.cage).toBe(1)

    const still = computePose({
      seed: 1,
      time: 0.8,
      state: celebrate,
      mood: "happy",
      stateAge: 0.8,
      reducedMotion: true,
    })
    expect(still.ribbons).toBe(0)
  })

  it("rests with lowered lids when nothing is scheduled", () => {
    const pose = asleep.pose(stillContext(0))
    expect(pose.eyes?.slit).toBeGreaterThan(0.5)
  })
})
