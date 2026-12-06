import { computePose, type AvatarStateDefinition, type Pose, type StateContext } from "open-bot-avatar"

/** One click, in seconds: crouch, hop, then a short landing. */
export const BOOP_S = 0.72

export interface BoopShape {
  lift: number
  sx: number
  sy: number
  arc: number
  slit: number
  roll: number
}

/**
 * Click reaction measured in the same family as a pointer-follow avatar:
 * a crouch, a single hop, then a landing squash. `age` is seconds from the click.
 */
export function boopShape(age: number): BoopShape {
  const u = Math.min(1, Math.max(0, age / BOOP_S))
  if (u < 0.18) {
    const t = u / 0.18
    const k = t * t * (3 - 2 * t)
    return { lift: 1.6 * k, sx: 1 + 0.14 * k, sy: 1 - 0.18 * k, arc: 0, slit: 0.18 * k, roll: 0 }
  }
  if (u < 0.62) {
    const p = (u - 0.18) / 0.44
    const air = Math.sin(Math.PI * p)
    const leave = Math.max(0, 1 - p * 3)
    return {
      lift: 1.6 * leave - 4.4 * air,
      sx: 1 + 0.14 * leave - 0.04 * air,
      sy: 1 - 0.18 * leave + 0.07 * air,
      arc: Math.min(1, p * 2.5),
      slit: 0.18 * leave,
      roll: 7 * air,
    }
  }
  const p = (u - 0.62) / 0.38
  const land = Math.sin(Math.PI * Math.min(1, p))
  return { lift: 0.8 * land, sx: 1 + 0.06 * land, sy: 1 - 0.08 * land, arc: Math.max(0, 1 - p), slit: 0, roll: 0 }
}

function apply(pose: Pose, shape: BoopShape) {
  pose.lift = shape.lift
  pose.sx = shape.sx
  pose.sy = shape.sy
  pose.roll = shape.roll
  pose.eyes = { arc: shape.arc, slit: shape.slit }
}

/** Hover: sits up a little and softens the eyes. The renderer turns the body toward the pointer. */
export const notice: AvatarStateDefinition = {
  id: "notice",
  pose(ctx) {
    const pose = ctx.rest(0.85)
    if (!ctx.reducedMotion) {
      pose.lift -= 1.4
      pose.sy = 1.03
      pose.sx = 0.99
    }
    pose.eyes = { arc: ctx.mood === "happy" ? 1 : 0.28, slit: 0 }
    pose.squintL = 0
    pose.squintR = 0
    return pose
  },
}

/** Click: one crouch-hop-land. A second click uses a new id so the age starts over. */
export const boop: AvatarStateDefinition = {
  id: "boop",
  pose(ctx) {
    const pose = ctx.rest()
    if (ctx.reducedMotion) {
      pose.eyes = { arc: 0.35, slit: 0 }
      return pose
    }
    apply(pose, boopShape(ctx.stateAge ?? 0))
    return pose
  },
}

/** Interview within a day: sits taller. The fact is stated in text beside it. */
export const interview: AvatarStateDefinition = {
  id: "interview",
  pose(ctx) {
    const pose = ctx.rest(1.05)
    pose.lift -= ctx.reducedMotion ? 1 : 2.2
    pose.sy = 1.04
    pose.pitch -= 0.08
    return pose
  },
}

/**
 * The package's "done" ribbon cage, started at the beginning of the turn.
 * The built-in state mounts as if the turn just finished (`startAge`), so a
 * click would sit still for a few seconds. This one begins at age 0 and then
 * repeats on the same cycle.
 */
export const celebrate: AvatarStateDefinition = {
  id: "celebrate",
  pose(ctx) {
    if (ctx.reducedMotion) return ctx.rest(1.25)
    return computePose({
      seed: ctx.seed,
      time: ctx.time,
      state: "done",
      mood: ctx.mood,
      stateAge: ctx.stateAge ?? 0,
      reducedMotion: false,
    })
  },
}

/** Offer received: one hop, then a held smile. Kept for the pose tests; the live offer mood uses `celebrate`. */
export const offer: AvatarStateDefinition = {
  id: "offer",
  pose(ctx) {
    const pose = ctx.rest(1.2)
    pose.eyes = { arc: 1, slit: 0 }
    if (ctx.reducedMotion) return pose
    const age = ctx.stateAge ?? 0
    if (age < 0.7) {
      const p = age / 0.7
      const air = Math.sin(Math.PI * p)
      const squash = p < 0.14 ? 1 - p / 0.14 : p > 0.86 ? (p - 0.86) / 0.14 : 0
      pose.lift = -4.2 * air + 1.2 * squash
      pose.sy = 1 + 0.06 * air - 0.1 * squash
      pose.sx = 1 - 0.03 * air + 0.08 * squash
      pose.roll = 5 * air
    }
    return pose
  },
}

/** Nothing scheduled: low lids, no pointer tracking until the pointer is on it. */
export const asleep: AvatarStateDefinition = {
  id: "asleep",
  pose(ctx) {
    const pose = ctx.rest(1.8)
    pose.eyes = { arc: 0, slit: 0.7 }
    pose.squintL = 0.4
    pose.squintR = 0.4
    pose.lift += 0.6
    return pose
  },
}

/** Test helper: a still context whose `rest` is the resting pose. */
export function stillContext(age: number, reduced = false): StateContext {
  const eyes = { arc: 0, slit: 0 }
  const base: Pose = {
    yaw: -0.3,
    pitch: 0.2,
    roll: 0,
    lift: 0,
    sx: 1,
    sy: 1,
    gazeX: 0,
    gazeY: 0,
    blink: 0,
    squintL: 0,
    squintR: 0,
    eyes,
    ribbons: 0,
    cage: 0,
    sweep: 0,
    marks: [],
  }
  const context = {
    seed: 1,
    time: age,
    t: reduced ? 0 : age,
    stateAge: age,
    mood: "neutral" as const,
    reducedMotion: reduced,
    live: reduced ? 0 : 1,
    sway: 1,
    wave: () => 0,
    base,
    rest: () => ({ ...base, eyes: { arc: 0, slit: 0 }, marks: [] }),
  }
  return context
}
