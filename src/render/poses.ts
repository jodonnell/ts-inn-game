import { CONFIG } from "@/src/sim/config"
import { dropsAt, type Drop, type Splash } from "./splash"
import {
  BODY,
  SIDES,
  signOf,
  standing,
  type Arm,
  type Leg,
  type OwnSpot,
  type Side,
  type Stance,
} from "./stance"

/*
 * What people's bodies do about what they are doing. Each pose is a function of
 * the picture's time alone, and of how far a job is, so it looks the same to
 * everyone who plays.
 *
 * A new pose is one more entry in `POSES`. `?poses` shows it along with the rest.
 */

export type Moment = Readonly<{
  /** The picture's time. */
  seconds: number
  /** With reduced motion, poses are held still. */
  isCalm: boolean
  /** The middle of what they work on, in their own space: on the floor, or so high up. */
  job?: Readonly<{ x: number; z: number; y?: number }> | null
  /** The hand that does it, if only one does. */
  hand?: Side
  /** How far someone has come who is waking up, from 0 to 1. */
  share?: number
}>

/** The arm whose hand is at a spot beside the body, or as near as it gets. */
export const armTowards = (side: Side, spot: OwnSpot, elbow = 0.4): Arm => {
  const { shoulder, arm } = BODY
  const out = signOf(side) * spot.x - shoulder.x
  const up = spot.y - shoulder.y
  const far = Math.hypot(out, up, spot.z)
  return {
    forward: Math.atan2(spot.z, -up),
    out: Math.asin(out / far),
    reach: Math.min(1, far / (arm.upper + arm.lower)),
    elbow,
  }
}

/** The same for someone whose body leans or turns, which takes the arm along. */
export const armTo = (
  { lean, twist, roll, rise }: Stance["body"],
  side: Side,
  spot: OwnSpot,
  elbow?: number,
): Arm => {
  const hip = BODY.hip.y
  const turnBack = (a: number, b: number, angle: number) => [
    a * Math.cos(angle) + b * Math.sin(angle),
    b * Math.cos(angle) - a * Math.sin(angle),
  ]
  // It is turned, then leant and then rolled: undone the other way round.
  const [z, x] = turnBack(spot.z, spot.x, twist)
  const [up, ahead] = turnBack(spot.y - hip - rise, z, lean)
  const [right, high] = turnBack(x, up, roll)
  return armTowards(side, { x: right, y: high + hip, z: ahead }, elbow)
}

/** Goes to and fro between -1 and 1, so many times a second. Calm, it stays at 0. */
const sway = ({ seconds, isCalm }: Moment, perSecond: number, ahead = 0) =>
  isCalm ? 0 : Math.sin(2 * Math.PI * (seconds * perSecond + ahead))

export const smooth = (share: number) => {
  const s = Math.min(1, Math.max(0, share))
  return s * s * (3 - 2 * s)
}
const between = (from: number, to: number, share: number) =>
  from + (to - from) * share
const lerpSpot = (from: OwnSpot, to: OwnSpot, share: number): OwnSpot => ({
  x: between(from.x, to.x, share),
  y: between(from.y, to.y, share),
  z: between(from.z, to.z, share),
})

/** The same names, with numbers some of the way from the one to the other. */
export const mixParts = <
  T extends
    Arm | Leg | Stance["body"] | Stance["head"] | Stance["face"] | Plunging,
>(
  from: T,
  to: T,
  share: number,
): T => {
  const ends = Object.entries(to) as [keyof T, number][]
  return Object.fromEntries(
    ends.map(([name, end]) => [
      name,
      between(from[name] as number, end, share),
    ]),
  ) as T
}

const bothArms = (
  body: Stance["body"],
  spotOf: (side: Side) => OwnSpot,
  elbow?: number,
) => ({
  left: armTo(body, "left", spotOf("left"), elbow),
  right: armTo(body, "right", spotOf("right"), elbow),
})
/** One foot a little ahead, to stand firm on. */
const braced = (apart: number): Stance["legs"] => ({
  left: { ahead: apart, up: 0, toes: 0 },
  right: { ahead: -apart, up: 0, toes: 0 },
})

const stand = standing

/** Turns are taken in a conversation: a few words, and then a nod or two. */
export const TURN_SECONDS = 4.8
const talk = (moment: Moment): Stance => {
  const rest = standing()
  const at = moment.isCalm ? 0.25 : (moment.seconds / TURN_SECONDS) % 1
  // Speaks in the first half, with a hand up, and listens in the other.
  const speaks = smooth(at / 0.16) * smooth((0.6 - at) / 0.16)
  const beat = speaks * sway(moment, 1.25)
  const nods = (1 - speaks) * smooth(sway(moment, 1.25) * 0.8)
  const raised = armTowards(
    "right",
    { x: -0.25 - 0.05 * beat, y: 0.64 + 0.04 * beat, z: 0.24 },
    0.6,
  )
  return {
    ...rest,
    arms: {
      left: rest.arms.left,
      right: mixParts(rest.arms.right, raised, speaks),
    },
    body: { ...rest.body, lean: 0.05 * speaks, twist: 0.06 * speaks },
    head: { turn: 0, nod: 0.16 * nods - 0.04 * speaks, tilt: 0.06 * beat },
    face: {
      ...rest.face,
      brows: 0.5 * speaks,
      open: speaks * (0.35 + 0.35 * sway(moment, 2.7)),
    },
  }
}

/** Talks and listens with the phone's handset at the right ear. */
const onPhone = (moment: Moment): Stance => {
  const { arms, body, head, face } = talk(moment)
  const rest = standing()
  return {
    ...rest,
    arms: {
      left: arms.left,
      right: armTowards("right", { x: -0.34, y: 1, z: 0.12 }, 0.9),
    },
    ...{ body: { ...rest.body, lean: body.lean }, face },
    head: { ...head, tilt: 0.08 },
  }
}

/** Where a job is when there is none, as in the line-up. */
const AHEAD: NonNullable<Moment["job"]> = { x: 0, z: 0.8 }

/** How near and how far a mop can be put to the floor. */
const MOP = { near: 0.42, far: 1.3 }

/** A mop: where it is on the floor, and the end of its handle. */
const mopAt = (moment: Moment) => {
  const spot = moment.job ?? AHEAD
  const z = Math.min(MOP.far, Math.max(MOP.near, spot.z))
  const x = Math.min(0.5, Math.max(-0.5, spot.x))
  const foot = {
    x: x + 0.17 * sway(moment, 1.3),
    y: 0.02,
    z: z + 0.05 * sway(moment, 0.65),
  }
  const held = { x: -0.02, y: 0.64, z: 0.31 }
  // The handle goes on a little past the upper hand.
  return { foot, held, grip: lerpSpot(foot, held, 1.12) }
}

/** Both hands at a mop, which goes over the mud. */
const scrub = (moment: Moment): Stance => {
  const { foot, held } = mopAt(moment)
  const push = sway(moment, 1.3)
  const body = { lean: 0.36, twist: 0.12 * push, roll: 0, rise: -0.045 }
  const far = Math.hypot(foot.x - held.x, foot.y - held.y, foot.z - held.z)
  const lower = lerpSpot(held, foot, 0.14 / far)
  return {
    ...standing(),
    arms: {
      left: armTo(body, "left", lower, 0.8),
      right: armTo(body, "right", held, 0.8),
    },
    legs: braced(0.09),
    body,
    head: { turn: 0.1 * push, nod: 0.12, tilt: 0 },
  }
}

/** How far from the middle of a toilet's bowl one stands to plunge it. */
export const PLUNGES_FROM = 0.7

/** Where on its handle the hands are, up from the cup, and where that ends. */
const PLUNGER_HELD = { left: 0.46, right: 0.56, end: 0.61 }

/** In so many seconds a toilet is plunged once, from pump to pop: twice if it is blocked. */
export const PLUNGES_IN = CONFIG.toilet.workSteps / CONFIG.stepsPerSecond / 2

/** How a plunger is, and who has it, at some time of a go. */
type Plunging = Readonly<{
  /** How high its cup is, and how much its handle leans. */
  cup: number
  /** How far the rubber gives: 1 is squashed, and -1 is stretched. */
  gives: number
  leans: number
  /** Of the body, and of the head. */
  lean: number
  twist: number
  rise: number
  nod: number
  turn: number
  /** How much they strain, and how much they start as it comes loose: from 0 to 1. */
  strains: number
  starts: number
}>
const PUMP = {
  up: {
    ...{
      cup: 0.42,
      gives: 0,
      leans: 0.92,
      lean: 0.2,
      twist: 0.05,
      rise: -0.02,
    },
    ...{ nod: 0, turn: 0, strains: 0.2, starts: 0 },
  },
  down: {
    ...{
      cup: 0.28,
      gives: 0.5,
      leans: 0.86,
      lean: 0.42,
      twist: -0.05,
      rise: -0.07,
    },
    ...{ nod: -0.22, turn: 0, strains: 0.5, starts: 0 },
  },
} satisfies Record<string, Plunging>
/** All their weight on it, which stays there. */
const SHOVED: Plunging = {
  ...{ cup: 0.24, gives: 1, leans: 0.82, lean: 0.46, twist: 0, rise: -0.09 },
  ...{ nod: -0.36, turn: 0, strains: 1, starts: 0 },
}
/** Hanging back from it, and it won't come. */
const HEAVES: Plunging = {
  ...{
    cup: 0.26,
    gives: -0.7,
    leans: 0.98,
    lean: -0.08,
    twist: 0,
    rise: -0.09,
  },
  ...{ nod: 0.2, turn: 0, strains: 1, starts: 0 },
}
/** Out it comes, and they turn their face away. */
const POPS: Plunging = {
  ...{ cup: 0.62, gives: 0.3, leans: 1.12, lean: -0.1, twist: 0.1, rise: 0 },
  ...{ nod: -0.1, turn: 0.35, strains: 0, starts: 1 },
}
/**
 * One go, by how far on it is. Two pumps, a shove with a run-up, and a long pull
 * until it gives.
 */
const PLUNGING: readonly (readonly [at: number, how: Plunging])[] = [
  [0, PUMP.up],
  [0.08, PUMP.down],
  [0.16, PUMP.up],
  [0.24, PUMP.down],
  [0.35, { ...PUMP.up, lean: 0.1, rise: 0.01 }],
  [0.44, SHOVED],
  [0.51, SHOVED],
  [0.63, HEAVES],
  [0.76, { ...HEAVES, cup: 0.27, gives: -1, lean: -0.11 }],
  [0.83, POPS],
  [
    0.91,
    { ...POPS, cup: 0.59, gives: 0, lean: -0.05, twist: 0.04, starts: 0.7 },
  ],
  [1, PUMP.up],
]
/** A little water at each push, and a lot as it pops out. */
const SPLASHES: readonly Splash[] = [
  { at: 0.07 * PLUNGES_IN, drops: 3, up: 1, out: 0.2 },
  { at: 0.23 * PLUNGES_IN, drops: 3, up: 1.1, out: 0.25 },
  { at: 0.42 * PLUNGES_IN, drops: 5, up: 1.4, out: 0.35 },
  { at: 0.78 * PLUNGES_IN, drops: 12, up: 2.3, out: 0.6 },
]
/** More of them than are ever in the air at once. */
export const MOST_DROPS = 16

/** How often they tremble in a second as they pull, and how far. */
const TREMBLES = { perSecond: 9, far: 0.012 }

const plungingAt = (moment: Moment): Plunging => {
  // Calm, the plunger is held down.
  const at = moment.isCalm ? 0.08 : (moment.seconds / PLUNGES_IN) % 1
  const next = PLUNGING.findIndex(([from]) => from > at)
  const [[from, before], [to, after]] = [PLUNGING[next - 1], PLUNGING[next]]
  const share = smooth((at - from) / (to - from))
  const how = mixParts(before, after, share)
  const pulls = smooth((at - 0.51) / 0.08) * smooth((0.78 - at) / 0.04)
  const shakes = pulls * TREMBLES.far * sway(moment, TREMBLES.perSecond)
  return { ...how, lean: how.lean + shakes, twist: how.twist + 2 * shakes }
}

/** A plunger: its cup in the bowl or over it, and spots up along its handle. */
const plungerAt = (moment: Moment) => {
  const { x } = moment.job ?? { x: 0 }
  const { cup, gives, leans } = plungingAt(moment)
  const foot = {
    // While they turn to it, it is held out ahead of them.
    x: Math.min(0.1, Math.max(-0.1, x)),
    y: cup,
    z: PLUNGES_FROM,
  }
  const up = (far: number): OwnSpot => ({
    x: foot.x,
    y: foot.y + far * Math.cos(leans),
    z: foot.z - far * Math.sin(leans),
  })
  const drops = moment.isCalm
    ? []
    : dropsAt(SPLASHES, moment.seconds, PLUNGES_IN, foot)
  return { foot, up, grip: up(PLUNGER_HELD.end), gives, drops }
}

/** Over a toilet with a plunger, which gets stuck and comes loose with a pop. */
const plunge = (moment: Moment): Stance => {
  const { up } = plungerAt(moment)
  const how = plungingAt(moment)
  const { lean, twist, rise, nod, turn, strains, starts } = how
  const body = { lean, twist, roll: 0, rise }
  return {
    ...standing(),
    arms: bothArms(body, (side) => up(PLUNGER_HELD[side]), 0.9),
    legs: braced(0.09),
    body,
    head: { turn, nod, tilt: 0 },
    face: {
      eyes: 1 - 0.6 * strains,
      brows: 0.6 * starts - 0.25 * strains,
      worry: 0.3 * starts - 0.5 * strains,
      smile: -0.7 * strains,
      open: 0.7 * starts,
    },
  }
}

/** How far before the door of a stove one crouches to see to its fire. */
export const FEEDS_FROM = 1.02
/** In so many seconds wood goes in and the embers are stirred: in one go at the job. */
export const FEEDS_IN = CONFIG.fire.workSteps / CONFIG.stepsPerSecond

/**
 * The hand is on a line that leads slantwise from before its shoulder to the door:
 * how high and how far from the door, as it takes something up and as it reaches in.
 */
const FEEDING = {
  ready: { y: 0.36, off: 0.75 },
  log: { y: 0.45, off: 0.5, lean: 0.7 },
  poker: { y: 0.5, off: 0.52, lean: 0.62 },
}
/** How much of that way is to the side. */
const SLANT = 0.4
/** How long a log is, how far from its end it is held, and how deep there is room for it. */
const LOG = { long: 0.5, held: 0.05, deep: 0.28 }
/** How far a poker goes ahead of the hand and behind it, and how far up when it is out. */
const POKER = { ahead: 0.64, behind: 0.09, up: 0.9 }

/** What is in the hand of someone who sees to a fire, and how far they reach in for it. */
const feedAt = (moment: Moment) => {
  // Calm, the poker is held in the embers.
  const at = moment.isCalm ? 0.75 : (moment.seconds / FEEDS_IN) % 1
  const sign = signOf(moment.hand ?? "right")
  /** A spot on the line, so far from the door. */
  const spot = (off: number, y: number): OwnSpot => ({
    x: sign * SLANT * off,
    y,
    z: FEEDS_FROM - Math.sqrt(1 - SLANT ** 2) * off,
  })
  const { ready, log, poker } = FEEDING
  if (at < 0.5) {
    const pushed = smooth((at - 0.1) / 0.22)
    const back = smooth((0.5 - at) / 0.1)
    const y = between(ready.y, log.y, smooth(at / 0.12))
    // With a last push it goes all the way in by itself.
    const slides = 0.6 * smooth((at - 0.3) / 0.1)
    const end = between(ready.off, log.off, pushed) + LOG.held - slides
    return {
      kind: "log" as const,
      foot: spot(Math.max(end - LOG.long, -LOG.deep), y),
      grip: spot(end, y),
      lean: between(0.45, log.lean, pushed * back),
      hand: spot(
        between(ready.off, log.off, pushed * back),
        between(ready.y, y, back),
      ),
    }
  }
  // It is levelled before it goes in, and comes up only once it is out: there is
  // iron and a rail over the door.
  const level = smooth((at - 0.5) / 0.08) * smooth((1 - at) / 0.08)
  const reach = smooth((at - 0.555) / 0.08) * smooth((0.945 - at) / 0.08)
  const stir = reach * Math.sin(2 * Math.PI * 6 * at)
  const poke = reach * Math.sin(2 * Math.PI * 4 * at)
  const pitch = between(POKER.up, -0.16, level)
  const y = between(ready.y, poker.y, level)
  const off = between(ready.off, poker.off + 0.04 * poke, reach)
  /** A spot so far along it from the hand. */
  const along = (far: number): OwnSpot => {
    const { x, ...rest } = spot(
      off - far * Math.cos(pitch),
      y + far * Math.sin(pitch),
    )
    return { ...rest, x: x + 0.16 * stir * far }
  }
  return {
    ...{ kind: "poker" as const, hand: along(0) },
    ...{ foot: along(POKER.ahead), grip: along(-POKER.behind) },
    lean: between(0.45, poker.lean, reach),
  }
}

/**
 * Crouched before a stove, with a hand on the knee: a log goes in, and then a poker
 * stirs the embers.
 */
const feedFire = (moment: Moment): Stance => {
  const { lean, hand } = feedAt(moment)
  const works = moment.hand ?? "right"
  // That shoulder is ahead of the other.
  const twist = -0.25 * signOf(works)
  const body = { lean, twist, roll: 0, rise: -0.15 }
  return {
    ...standing(),
    arms: bothArms(
      body,
      (side) =>
        side === works ? hand : { x: signOf(side) * 0.14, y: 0.27, z: 0.2 },
      0.7,
    ),
    legs: braced(0.1),
    body,
    // They look at the fire, and keep their head off the stove.
    head: { turn: -twist, nod: 0.05 - lean, tilt: 0 },
    face: { eyes: 0.9, brows: 0.2, worry: 0, smile: 0.2, open: 0 },
  }
}

/** How far before a cobweb one stands to sweep it away, if there is room. */
export const SWEEPS_FROM = 1.15
/** How high the duster goes if there is no web, and how wide it goes round. */
const DUSTER = { high: 1.6, round: 0.1 }
/** Where the lower hand has it, and how far up from there the other is. */
const DUSTER_HELD = {
  low: { x: -0.03, y: 0.61, z: 0.24 },
  ...{ apart: 0.16, end: 0.1 },
}

/** A duster on a long handle, which goes round and round to wind up a web. */
const dusterAt = (moment: Moment) => {
  const { x, y = DUSTER.high, z } = moment.job ?? AHEAD
  const foot = {
    x: x + DUSTER.round * sway(moment, 1.1),
    y: y + DUSTER.round * sway(moment, 1.1, 0.25),
    z,
  }
  const { low, apart, end } = DUSTER_HELD
  const far = Math.hypot(foot.x - low.x, foot.y - low.y, foot.z - low.z)
  return {
    ...{ foot, low, upper: lerpSpot(low, foot, apart / far) },
    grip: lerpSpot(foot, low, 1 + end / far),
  }
}

/** Looks up at a cobweb, with both hands on a duster that goes round in it. */
const sweep = (moment: Moment): Stance => {
  const { low, upper } = dusterAt(moment)
  const round = sway(moment, 1.1)
  const body = { lean: 0, twist: 0.08 * round, roll: 0, rise: 0 }
  return {
    ...standing(),
    arms: bothArms(body, (side) => (side === "left" ? low : upper), 0.8),
    legs: braced(0.09),
    body,
    head: { turn: 0.06 * round, nod: -0.32, tilt: 0.06 },
    // Dust falls down on them.
    face: { eyes: 0.7, brows: 0.3, worry: 0.3, smile: -0.3, open: 0 },
  }
}

/** How far before the middle of a board one kneels to hammer on it. */
export const HAMMERS_FROM = 0.78
/** From the hand to the head of a hammer, how far it goes on behind it, and blows a second. */
const HAMMER = { long: 0.32, behind: 0.05, perSecond: 1.8 }
/** Where the hand has it at a blow and before the next one, and how far it points up then. */
const BLOW = {
  down: { hand: { x: -0.1, y: 0.17, z: 0.48 }, up: -0.32 },
  raised: { hand: { x: -0.32, y: 0.42, z: 0.44 }, up: 1.1 },
}

/** How far a hammer is raised, from 0 to 1: up slowly, down at once, and a short rest. */
const raisedAt = ({ seconds, isCalm }: Moment) => {
  const at = isCalm ? 0 : (seconds * HAMMER.perSecond) % 1
  return at < 0.62
    ? smooth(at / 0.55)
    : Math.max(0, 1 - ((at - 0.62) / 0.16) ** 2)
}

const hammerAt = (moment: Moment) => {
  const { down, raised } = BLOW
  const share = raisedAt(moment)
  const hand = lerpSpot(down.hand, raised.hand, share)
  const up = between(down.up, raised.up, share)
  // Out to the side while it is up, clear of their head
  const aside = between(0.06, -0.1, share)
  const along = (far: number): OwnSpot => ({
    x: hand.x + (far / HAMMER.long) * aside,
    y: hand.y + far * Math.sin(up),
    z: hand.z + far * Math.cos(up),
  })
  return { hand, foot: along(HAMMER.long), grip: along(-HAMMER.behind) }
}

/** Down on their knees at a board, with one hand on it and a hammer in the other. */
const repair = (moment: Moment): Stance => {
  const { hand } = hammerAt(moment)
  const raised = raisedAt(moment)
  const body = {
    lean: between(0.8, 0.62, raised),
    ...{ twist: -0.12 * raised, roll: 0, rise: -0.15 },
  }
  return {
    ...standing(),
    arms: bothArms(
      body,
      (side) => (side === "right" ? hand : { x: 0.16, y: 0.1, z: 0.42 }),
      0.7,
    ),
    legs: braced(0.1),
    body,
    head: { turn: 0, nod: 0.05 - 0.5 * body.lean, tilt: 0 },
    face: { eyes: 0.85, brows: -0.3, worry: -0.4, smile: 0, open: 0 },
  }
}

/** Over the bed with both hands on the quilt, which go apart and together. */
const makeBed = (moment: Moment): Stance => {
  const wide = sway(moment, 0.85)
  const body = {
    lean: 0.66,
    twist: 0.08 * sway(moment, 0.425),
    roll: 0,
    rise: -0.03,
  }
  return {
    ...standing(),
    arms: bothArms(
      body,
      (side) => ({
        x: signOf(side) * (0.2 + 0.09 * wide),
        y: 0.63,
        z: 0.53,
      }),
      0.9,
    ),
    legs: braced(0.08),
    body,
    head: { turn: 0.12 * wide, nod: -0.25, tilt: 0 },
  }
}

/** At the coffee machine: one hand holds it, and the other pours from over it. */
const refill = (moment: Moment): Stance => {
  const pour = sway(moment, 0.7)
  const body = { lean: 0.14, twist: 0.04 * pour, roll: 0, rise: 0 }
  return {
    ...standing(),
    arms: {
      left: armTo(body, "left", { x: 0.16, y: 0.7, z: 0.34 }, 0.6),
      right: armTo(
        body,
        "right",
        { x: -0.1, y: 0.88 + 0.05 * pour, z: 0.31 },
        0.6,
      ),
    },
    legs: braced(0.05),
    body,
    head: { turn: -0.08, nod: 0.06 + 0.04 * pour, tilt: 0 },
  }
}

/** Bent down to something on the floor, slowly, with a hand on the back. */
const stoop = (moment: Moment): Stance => {
  const gropes = sway(moment, 0.6)
  const spot = moment.job ?? AHEAD
  const body = { lean: 1.05 + 0.03 * gropes, twist: 0.12, roll: 0, rise: -0.1 }
  return {
    ...standing(),
    arms: {
      left: armTo(body, "left", { x: 0.12, y: 0.52, z: -0.12 }, 0.9),
      right: armTo(
        body,
        "right",
        {
          x: Math.min(0.1, Math.max(-0.3, spot.x)) + 0.04 * gropes,
          y: 0.12,
          z: Math.min(0.55, Math.max(0.35, spot.z)),
        },
        0.3,
      ),
    },
    legs: braced(0.08),
    body,
    head: { turn: 0, nod: -0.35, tilt: 0.05 * gropes },
    face: { eyes: 0.7, brows: -0.1, worry: 0.6, smile: -0.6, open: 0.15 },
  }
}

/** Where a cigarette is from the hand that holds it: its middle. */
export const CIGARETTE_AT = { x: 0.03, y: 0.045, z: 0.05 }
/** One drag on it takes so many seconds, from one to the next. */
const DRAG_SECONDS = 5.5
/** Standing about with a cigarette, which goes to the mouth now and then. */
const smoke = (moment: Moment): Stance => {
  const breath = sway(moment, 0.2)
  const at = moment.isCalm ? 0 : (moment.seconds / DRAG_SECONDS) % 1
  const drags = smooth((at - 0.1) / 0.12) * smooth((0.42 - at) / 0.12)
  // And then it goes out through the mouth, up into the air.
  const blows = smooth((at - 0.44) / 0.08) * smooth((0.72 - at) / 0.12)
  const body = { lean: 0.08 + 0.012 * breath, twist: 0, roll: 0.03, rise: 0 }
  const low = armTowards("right", { x: -0.3, y: 0.66, z: 0.2 }, 0.8)
  const high = armTowards("right", { x: -0.12, y: 0.9, z: 0.3 }, 0.9)
  return {
    ...standing(),
    arms: {
      // Over the belly, under the other elbow
      left: armTo(body, "left", { x: -0.06, y: 0.53, z: 0.2 }, 0.8),
      right: mixParts(low, high, drags),
    },
    body,
    head: { turn: 0.12 * blows, nod: 0.05 - 0.22 * blows, tilt: 0.05 },
    face: {
      ...{ eyes: 0.65 - 0.3 * drags, brows: 0, worry: -0.2, smile: -0.3 },
      open: 0.35 * blows,
    },
  }
}

/** Out of breath: bent over with the hands on the knees, puffing. */
const puff = (moment: Moment): Stance => {
  const heave = sway(moment, 1.1)
  const body = {
    lean: 0.82 - 0.06 * heave,
    twist: 0,
    roll: 0,
    rise: -0.05 + 0.012 * heave,
  }
  return {
    ...standing(),
    arms: bothArms(
      body,
      (side) => ({ x: signOf(side) * 0.1, y: 0.27, z: 0.14 }),
      0.9,
    ),
    body,
    head: { turn: 0, nod: -0.35 - 0.08 * heave, tilt: 0 },
    face: {
      ...{ eyes: 0.6, brows: 0.4, worry: 0.8, smile: -0.3 },
      open: 0.5 + 0.35 * heave,
    },
  }
}

/** Soaked and waiting: huddled up, arms round themselves, trembling. */
const shiver = (moment: Moment): Stance => {
  // It comes over them in waves.
  const wave = 0.55 + 0.45 * sway(moment, 0.4)
  const shake = wave * sway(moment, 8)
  const body = {
    lean: 0.2,
    twist: 0.09 * shake,
    roll: 0.035 * shake,
    rise: -0.035,
  }
  return {
    ...standing(),
    arms: bothArms(
      body,
      (side) => ({
        x: signOf(side) * -0.16 + 0.03 * shake,
        y: side === "left" ? 0.66 : 0.56,
        z: side === "left" ? 0.3 : 0.27,
      }),
      1.1,
    ),
    body,
    head: { turn: 0.05 * shake, nod: 0.2, tilt: 0.03 * shake },
    face: {
      ...{ eyes: 0.75, brows: 0.3, worry: 1, smile: -1 },
      open: 0.15 + 0.12 * shake,
    },
  }
}

/** A weight off their mind: a hand on the heart, a deep breath and a smile. */
const relief = (moment: Moment): Stance => {
  const sigh = sway(moment, 0.35)
  const body = { lean: -0.06 + 0.04 * sigh, twist: 0, roll: 0, rise: 0 }
  return {
    ...standing(),
    arms: {
      left: standing().arms.left,
      right: armTo(body, "right", { x: 0.03, y: 0.63, z: 0.23 }, 0.9),
    },
    body,
    head: { turn: 0, nod: -0.1 + 0.05 * sigh, tilt: 0.1 },
    face: { eyes: 0.85, brows: 0.8, worry: 0.3, smile: 1, open: 0 },
  }
}

/** Both hands at the cheeks, and the mouth open. */
const dismay = (moment: Moment): Stance => {
  const shake = sway(moment, 0.9)
  const body = { lean: -0.06, twist: 0, roll: 0.03 * shake, rise: 0 }
  return {
    ...standing(),
    arms: bothArms(
      body,
      (side) => ({ x: signOf(side) * 0.23, y: 0.98, z: 0.22 }),
      0.9,
    ),
    body,
    head: { turn: 0.14 * shake, nod: -0.04, tilt: 0 },
    face: { eyes: 1.25, brows: 1, worry: 1, smile: -1, open: 1 },
  }
}

/** Both arms up in the air, flailing, and screaming at the top of their voice. */
const panic = (moment: Moment): Stance => {
  const flail = sway(moment, 2.3)
  const body = { lean: -0.04, twist: 0.1 * flail, roll: 0.05 * flail, rise: 0 }
  return {
    ...standing(),
    arms: bothArms(
      body,
      (side) => ({
        // Clear of the head, which is as wide as arms are long
        x: signOf(side) * 0.52,
        y: 1.04 + 0.2 * signOf(side) * flail,
        z: 0.2,
      }),
      1,
    ),
    body,
    head: { turn: 0.12 * flail, nod: -0.2, tilt: 0.06 * flail },
    face: { eyes: 1.35, brows: 1, worry: 1, smile: -1, open: 1 },
  }
}

/** Bitten from behind: they hop, with both hands on their bum, and yelp. */
const yowch = (moment: Moment): Stance => {
  const hops = 2.2
  const up = 0.22 * Math.max(0, sway(moment, hops))
  const wince = sway(moment, 2 * hops)
  const body = { lean: 0.16, twist: 0, roll: 0.05 * wince, rise: up }
  return {
    ...standing(),
    arms: bothArms(
      body,
      (side) => ({
        x: signOf(side) * 0.12,
        y: 0.45 + body.rise,
        z: -0.2,
      }),
      1.2,
    ),
    legs: {
      left: { ahead: 0.06, up, toes: 0.5 * Math.min(1, 5 * up) },
      right: { ahead: -0.06, up, toes: 0.5 * Math.min(1, 5 * up) },
    },
    body,
    head: { turn: 0.1 * wince, nod: -0.28, tilt: 0.06 * wince },
    face: { eyes: 1.4, brows: 1, worry: 1, smile: -1, open: 1 },
  }
}

/** Arms crossed, chin up, tapping with a foot. */
const cross = (moment: Moment): Stance => {
  const tap = Math.max(0, sway(moment, 2.2))
  const no = sway(moment, 0.7) * smooth(2 * sway(moment, 0.12))
  const body = { lean: -0.08, twist: 0.04 * no, roll: 0, rise: 0 }
  return {
    ...standing(),
    arms: bothArms(
      body,
      (side) => ({
        x: signOf(side) * -0.15,
        y: side === "left" ? 0.62 : 0.57,
        z: side === "left" ? 0.24 : 0.2,
      }),
      1.3,
    ),
    legs: {
      left: { ahead: 0, up: 0, toes: 0 },
      right: { ahead: 0.1, up: 0.02, toes: -0.1 - 0.35 * tap },
    },
    body,
    head: { turn: 0.2 * no, nod: -0.06, tilt: 0.05 },
    face: { eyes: 0.8, brows: -0.4, worry: -1, smile: -1, open: 0 },
  }
}

/** A start, as at somebody who walks in: both hands go up. */
const jolt = (moment: Moment): Stance => {
  const shake = sway(moment, 3)
  const body = { lean: -0.14, twist: 0, roll: 0, rise: 0 }
  return {
    ...standing(),
    arms: bothArms(
      body,
      (side) => ({
        x: signOf(side) * 0.38,
        y: 1 + 0.01 * shake,
        z: 0.16,
      }),
      0.6,
    ),
    body,
    head: { turn: 0, nod: -0.08, tilt: 0 },
    face: { eyes: 1.3, brows: 1, worry: 0.6, smile: -0.6, open: 0.8 },
  }
}

/** At a stampede: they hop on the spot with their hands in the air, and gape at it. */
const aghast = (moment: Moment): Stance => {
  const hop = Math.abs(sway(moment, 1.6))
  const wave = sway(moment, 3.1)
  const rise = 0.13 * hop
  const body = { lean: -0.12, twist: 0.05 * wave, roll: 0, rise }
  const foot = { ahead: 0, up: rise, toes: 0.5 * hop }
  return {
    ...standing(),
    arms: bothArms(
      body,
      (side) => ({
        x: signOf(side) * (0.42 + 0.03 * wave),
        y: 1.02 + rise,
        z: 0.14,
      }),
      0.6,
    ),
    legs: { left: foot, right: foot },
    body,
    head: { turn: 0, nod: -0.06, tilt: 0.05 * wave },
    face: { eyes: 1.35, brows: 1, worry: 0.8, smile: -0.5, open: 1 },
  }
}

/** Shouts at somebody, with a fist in the air. */
const scold = (moment: Moment): Stance => {
  const beat = sway(moment, 2.4)
  const rest = standing()
  const body = { lean: 0.12 + 0.02 * beat, twist: 0.08, roll: 0, rise: 0 }
  return {
    ...rest,
    arms: {
      left: armTo(body, "left", { x: 0.3, y: 0.55, z: 0.06 }, 0.9),
      right: armTo(
        body,
        "right",
        { x: -0.36, y: 0.98 + 0.05 * beat, z: 0.2 },
        0.8,
      ),
    },
    legs: braced(0.07),
    body,
    head: { turn: 0, nod: 0.03 * beat, tilt: 0 },
    face: {
      ...{ eyes: 1, brows: -0.5, worry: -1, smile: -1 },
      open: 0.7 + 0.25 * beat,
    },
  }
}

/** A breath as deep as can be, with the shoulders up and the eyes all but shut. */
const breatheIn = (): Stance => {
  const body = { lean: -0.2, twist: 0, roll: 0, rise: 0.02 }
  const arm: Arm = { forward: -0.15, out: 0.62, reach: 0.9, elbow: 0.9 }
  return {
    ...standing(),
    arms: { left: arm, right: arm },
    body,
    head: { turn: 0, nod: -0.32, tilt: 0 },
    face: { eyes: 0.15, brows: 0.9, worry: 0.7, smile: -0.4, open: 0.1 },
  }
}

/** And out with all of it: they sag, and shake their head. */
const letGo = (moment: Moment): Stance => {
  const no = sway(moment, 0.7)
  const arm: Arm = { forward: 0.42, out: 0.06, reach: 1, elbow: 0.1 }
  return {
    ...standing(),
    arms: { left: arm, right: arm },
    legs: braced(0.04),
    body: { lean: 0.42, twist: 0.03 * no, roll: 0, rise: -0.07 },
    head: { turn: 0.22 * no, nod: 0.1, tilt: 0.06 },
    face: { eyes: 0.35, brows: 0.5, worry: 1, smile: -1, open: 0.75 },
  }
}

/** Turned away: the head hangs, and so do the arms. */
const slump = (moment: Moment): Stance => {
  const sigh = sway(moment, 0.3)
  const arm: Arm = { forward: 0.22, out: 0.04, reach: 1, elbow: 0.1 }
  return {
    ...standing(),
    arms: { left: arm, right: arm },
    body: { lean: 0.22 + 0.02 * sigh, twist: 0, roll: 0, rise: -0.04 },
    head: { turn: 0, nod: 0.34, tilt: 0.08 },
    face: { eyes: 0.6, brows: 0.2, worry: 1, smile: -1, open: 0 },
  }
}

/*
 * In bed, people hold themselves as if they stood there: `inBed.ts` lays them
 * down. So `lean` brings the chest up off the mattress.
 */

/** On their back with the head on a pillow, until how far it is wakes them. */
const wake = (moment: Moment): Stance => {
  const awake = smooth(((moment.share ?? 0.5) - 0.4) / 0.2)
  const breath = (1 - 0.5 * awake) * sway(moment, 0.2)
  const arm: Arm = { forward: 0.03, out: 0.04, reach: 0.97, elbow: 0.2 }
  return {
    ...standing(),
    arms: { left: arm, right: arm },
    body: { lean: 0.2 + 0.014 * breath, twist: 0, roll: 0, rise: 0 },
    head: { turn: 0.24, nod: 0.45 + 0.02 * breath, tilt: 0.08 },
    face: {
      ...{ eyes: 0.8 * awake, brows: 0.35 * awake, worry: 0.2 * awake },
      ...{ smile: 0, open: 0.12 * (1 - awake) },
    },
  }
}

/** A start, as at thunder. */
const startle = (moment: Moment): Stance => {
  const lying = wake(moment)
  return {
    ...lying,
    body: { ...lying.body, lean: 0.31 },
    head: { turn: 0.1, nod: 0.52, tilt: 0 },
    face: { eyes: 1.25, brows: 1, worry: 0.7, smile: -0.4, open: 0.35 },
  }
}

/** The head up off the pillow, to be heard through the door. */
const callOut = (moment: Moment): Stance => {
  const beat = sway(moment, 2.4)
  const lying = wake(moment)
  return {
    ...lying,
    body: { lean: 0.58, twist: 0.12, roll: 0, rise: 0 },
    head: { turn: 0.55, nod: 0.06 - 0.04 * beat, tilt: 0 },
    face: {
      ...{ eyes: 0.9, brows: 0.7, worry: 0.3, smile: 0 },
      open: 0.78 + 0.22 * beat,
    },
  }
}

/** Up on the left hand, to look at what is beside the bed on that side. */
const propUp = (moment: Moment): Stance => {
  const breath = sway(moment, 0.27)
  const body = { lean: 1 + 0.01 * breath, twist: 0.7, roll: 0, rise: 0 }
  return {
    ...standing(),
    arms: {
      left: armTo(body, "left", { x: 0.31, y: 0.7, z: -0.07 }, 0.3),
      right: armTo(body, "right", { x: 0.02, y: 0.3, z: 0.2 }, 0.6),
    },
    body,
    head: { turn: 1.2, nod: -0.35, tilt: 0.45 },
    face: { eyes: 0.85, brows: 0.2, worry: 0.4, smile: -0.2, open: 0 },
  }
}

/**
 * Sitting up in bed, woken and cross, with both hands on the quilt. `share` is how
 * much they shout: with a fist in the air.
 */
const sitUp = (moment: Moment): Stance => {
  const shouts = moment.share ?? 0.5
  const beat = sway(moment, 2.4)
  const breath = sway(moment, 0.27)
  const body = {
    lean: 1.15 + 0.01 * breath + 0.12 * shouts,
    ...{ twist: 0.08 * shouts, roll: 0, rise: 0 },
  }
  const lap = (side: Side) =>
    armTo(body, side, { x: signOf(side) * 0.17, y: 0.3, z: 0.24 }, 0.5)
  const fist = armTo(
    body,
    ...(["right", { x: -0.3, y: 0.42, z: 0.75 + 0.05 * beat }, 0.5] as const),
  )
  return {
    ...standing(),
    arms: { left: lap("left"), right: mixParts(lap("right"), fist, shouts) },
    body,
    head: { turn: 0.1, nod: 0.3 + 0.03 * beat * shouts, tilt: 0 },
    face: {
      ...{ eyes: 0.85 + 0.15 * shouts, brows: -0.5, worry: -1, smile: -1 },
      open: shouts * (0.7 + 0.25 * beat),
    },
  }
}

/** Where someone who reads in bed holds their phone: its middle, and how it is tipped. */
export const PHONE_AT = { x: 0, y: 0.19, z: 0.37, tip: -2.75 }

/** Sitting up in bed as `sitUp` does, with a phone in both hands, at ease. */
const readInBed = (moment: Moment): Stance => {
  const breath = sway(moment, 0.27)
  // A thumb goes over it now and then.
  const swipe = Math.max(0, sway(moment, 0.9)) * smooth(2 * sway(moment, 0.13))
  const body = { lean: 1.15 + 0.01 * breath, twist: 0, roll: 0, rise: 0 }
  const { x, y, z } = PHONE_AT
  return {
    ...standing(),
    arms: bothArms(
      body,
      (side) => ({
        x: x + signOf(side) * 0.07,
        y: y + 0.065 - (side === "left" ? 0.02 * swipe : 0),
        z: z - 0.05 + (side === "left" ? 0.02 * swipe : 0),
      }),
      0.7,
    ),
    body,
    head: { turn: 0, nod: 0.7 + 0.02 * breath, tilt: 0.05 },
    face: { eyes: 0.8, brows: 0.1, worry: 0.1, smile: 0.15, open: 0 },
  }
}

/** On the edge of something as high as their knees, about to get up. */
const perch = (moment: Moment): Stance => {
  const breath = sway(moment, 0.27)
  const body = { lean: 0.16 + 0.01 * breath, twist: 0, roll: 0, rise: -0.1 }
  const leg: Leg = { ahead: 0.2, up: 0, toes: 0.1 }
  return {
    ...standing(),
    arms: bothArms(
      body,
      (side) => ({ x: signOf(side) * 0.17, y: 0.35, z: 0.17 }),
      0.7,
    ),
    legs: { left: leg, right: leg },
    body,
    head: { turn: 0, nod: -0.05, tilt: 0 },
  }
}

/** Where the hands of someone are who works at a desk, with a laptop on it. */
export const KEYS_AT = { x: 0.085, y: 0.655, z: 0.35 }

/** Both arms of someone who types with their hands at these keys. */
const typing = (
  moment: Moment,
  body: Stance["body"],
  { x, y, z }: OwnSpot,
): Stance["arms"] => {
  // They type for a while, and then think.
  const types = smooth(1.2 + 2 * sway(moment, 0.11))
  const tap = (side: Side) =>
    0.012 *
    types *
    Math.max(0, sway(moment, side === "left" ? 2.3 : 3.1, x * signOf(side)))
  return bothArms(
    body,
    (side) => ({
      x: signOf(side) * x + 0.012 * types * sway(moment, 0.7),
      y: y + tap(side),
      z,
    }),
    0.8,
  )
}

/** On a chair with their legs under a desk, typing with both hands. */
const work = (moment: Moment): Stance => {
  const breath = sway(moment, 0.27)
  const body = { lean: 0.2 + 0.01 * breath, twist: 0, roll: 0, rise: -0.13 }
  const leg: Leg = { ahead: 0.17, up: 0, toes: 0.1 }
  return {
    ...standing(),
    arms: typing(moment, body, { ...KEYS_AT, y: KEYS_AT.y + body.rise }),
    legs: { left: leg, right: leg },
    body,
    head: {
      turn: 0.05 * sway(moment, 0.31),
      nod: 0.1 + 0.02 * breath,
      tilt: 0,
    },
    face: { eyes: 0.9, brows: 0.1, worry: 0, smile: 0.1, open: 0 },
  }
}

/** How high the hips are of who sits with their feet on the floor. */
export const SEATED = 0.46

/** On a seat with their feet on the floor before it, leaning back. */
const sitBack = (moment: Moment): Stance => {
  const breath = sway(moment, 0.27)
  const body = {
    ...{ lean: -0.16 + 0.01 * breath, twist: 0, roll: 0 },
    rise: SEATED - BODY.hip.y,
  }
  const leg = (side: Side): Leg => ({
    ...{ ahead: side === "left" ? 0.27 : 0.23, up: 0, toes: 0 },
  })
  return {
    ...standing(),
    // Their hands in their lap
    arms: bothArms(
      body,
      (side) => ({ x: signOf(side) * 0.13, y: SEATED + 0.09, z: 0.16 }),
      0.7,
    ),
    legs: { left: leg("left"), right: leg("right") },
    body,
    head: { turn: 0, nod: 0.12 + 0.01 * breath, tilt: 0 },
    face: { eyes: 0.95, brows: 0.1, worry: 0, smile: 0.35, open: 0 },
  }
}

/** The same with a phone in both hands, held as in bed. */
const readInSeat = (moment: Moment): Stance => {
  const { arms, head, face } = readInBed(moment)
  return { ...sitBack(moment), arms, head, face }
}

/** Where the laptop is of who has it on their knees: the middle of its underside. */
export const LAPTOP_AT = { x: 0, y: 0.5, z: 0.31, tip: 0.06 }

/** On the same seat, typing on a laptop on their knees. */
const workInSeat = (moment: Moment): Stance => {
  const calm = sitBack(moment)
  const body = { ...calm.body, lean: calm.body.lean + 0.24 }
  const { y, z } = LAPTOP_AT
  const { head, face } = work(moment)
  return {
    ...calm,
    arms: typing(moment, body, { x: KEYS_AT.x, y: y + 0.07, z: z - 0.05 }),
    body,
    head: { ...head, nod: head.nod + 0.22 },
    face,
  }
}

/** Where a shut laptop is under the left arm of who stands: its middle. */
export const UNDER_ARM = { x: 0.225, y: 0.55, z: 0.05 }
/** That arm, down its outer side with the hand under its edge. */
export const CARRYING = armTowards(
  "left",
  { x: UNDER_ARM.x + 0.05, y: UNDER_ARM.y - 0.13, z: UNDER_ARM.z + 0.02 },
  0.6,
)

/** The hand of someone who fills a cup there, */
const FILLED_AT = { x: -0.06, y: 0.6, z: 0.47 }
/** and how far they lean over for that. */
const FILLS_LEANING = 0.3
/** At the coffee machine: a cup held to it, and the other hand on the cupboard. */
const fillCup = (moment: Moment): Stance => {
  const breath = sway(moment, 0.27)
  const body = {
    lean: FILLS_LEANING + 0.01 * breath,
    twist: 0.1,
    roll: 0,
    rise: 0,
  }
  return {
    ...standing(),
    arms: {
      left: armTo(body, "left", { x: 0.19, y: 0.57, z: 0.36 }, 0.5),
      right: armTo(body, "right", FILLED_AT, 0.5),
    },
    legs: braced(0.05),
    body,
    head: { turn: -0.05, nod: 0.2 + 0.02 * breath, tilt: 0 },
  }
}

/** Where a cup is from the hand that holds it: its underside. */
export const CUP_AT = { x: 0.02, y: -0.03, z: 0.06 }
/** One goes to their mouth every so many seconds, and stays there for some. */
const SIPS = { first: 0.8, every: 4.2, for: 1.5 }
/** A cup goes all the way up or down in so many seconds. */
export const LIFT_CUP = 0.45

/**
 * Whether a cup is at their mouth, or on its way there, so many seconds after they
 * have sat down with it.
 */
export const isSippingAt = (seconds: number): boolean =>
  seconds >= SIPS.first && (seconds - SIPS.first) % SIPS.every < SIPS.for

/**
 * Someone who holds themselves like this, and has a cup in their right hand so far,
 * which goes to their mouth by `sip`. It comes from the machine by `fills`.
 */
export const withCup = (
  stance: Stance,
  { share, sip, fills }: Readonly<Record<"share" | "sip" | "fills", number>>,
): Stance => {
  if (share === 0) return stance
  const { arms, head } = stance
  // They lean over to it, or don't reach that far.
  const lean = Math.max(stance.body.lean, FILLS_LEANING)
  const body = mixParts(stance.body, { ...stance.body, lean }, fills)
  const low = { x: -0.24, y: 0.6 + body.rise, z: 0.24 }
  const held = armTo(body, "right", lerpSpot(low, FILLED_AT, fills), 0.6)
  // The head goes along with the chest, and so does this.
  const raised = armTowards("right", { x: -0.09, y: 0.94, z: 0.25 }, 0.9)
  const right = mixParts(held, raised, sip)
  const nod = between(head.nod, 0.02, share * sip)
  return {
    ...{ ...stance, body },
    arms: {
      left: arms.left,
      right: mixParts(arms.right, right, smooth(share)),
    },
    head: { turn: head.turn * (1 - share * sip), nod, tilt: head.tilt },
  }
}

const POSES = {
  ...{ stand, talk, onPhone },
  // Jobs
  ...{ scrub, plunge, feedFire, sweep, repair, makeBed, refill },
  // Of Sally, who is old and smokes
  ...{ stoop, smoke },
  // Of guests at the coffee machine
  ...{ fillCup },
  // After running for too long
  ...{ puff },
  // Feelings
  ...{
    shiver,
    relief,
    dismay,
    panic,
    yowch,
    cross,
    slump,
    jolt,
    aghast,
    breatheIn,
    letGo,
    scold,
  },
  // In bed, and out of it
  ...{ wake, startle, callOut, propUp, sitUp, readInBed, perch },
  // At the desk of their room
  ...{ work },
  // In a seat in the lobby
  ...{ sitBack, readInSeat, workInSeat },
} as const satisfies Record<string, (moment: Moment) => Stance>
export type PoseName = keyof typeof POSES
export const POSE_NAMES = Object.keys(POSES) as PoseName[]

export const poseAt = (pose: PoseName, moment: Moment): Stance =>
  POSES[pose](moment)

/** Something in someone's hands, in their own space, from its foot up. */
type Held = Readonly<{ foot: OwnSpot; grip: OwnSpot }>

export type ToolKind = "mop" | "plunger" | "duster" | "hammer" | "log" | "poker"
export type Tool = Held &
  Readonly<{
    kind: ToolKind
    /** How far its foot is squashed, up to 1, or stretched, down to -1. */
    gives?: number
    /** Water that it throws about. */
    drops?: readonly Drop[]
  }>

/** The tool that goes with a pose at some time, just where the hands of it are. */
const TOOLS: Partial<Record<PoseName, (moment: Moment) => Tool>> = {
  scrub: (moment) => ({ kind: "mop", ...mopAt(moment) }),
  plunge: (moment) => ({ kind: "plunger", ...plungerAt(moment) }),
  feedFire: feedAt,
  sweep: (moment) => ({ kind: "duster", ...dusterAt(moment) }),
  repair: (moment) => ({ kind: "hammer", ...hammerAt(moment) }),
}

export const toolAt = (pose: PoseName, moment: Moment): Tool | null => {
  const tool = TOOLS[pose]?.(moment)
  if (!tool) return null
  const { kind, foot, grip, gives = 0, drops = [] } = tool
  return { kind, foot, grip, gives, drops }
}

/** Any number of sides, for arms and legs. */
export const mixSides = <T extends Arm | Leg>(
  one: Readonly<Record<Side, T>>,
  other: Readonly<Record<Side, T>>,
  share: number,
) => {
  const [left, right] = SIDES.map((side) =>
    mixParts(one[side], other[side], share),
  )
  return { left, right }
}
