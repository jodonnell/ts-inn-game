import { CONFIG } from "@/src/sim/config"
import { lerp, lerpSpot, smooth } from "@/src/shared/render/easing"
import {
  AHEAD,
  armTo,
  bothArms,
  braced,
  mixParts,
  sway,
  type Moment,
} from "./limbs"
import { dropsAt, type Drop, type Splash } from "./splash"
import {
  signOf,
  standing,
  type OwnSpot,
  type Stance,
} from "@/src/shared/render/stance"

/*
 * How people hold themselves as they work, with the tools that they have in hand.
 */

/** How near and how far a mop can be put to the floor. */
const MOP = { near: 0.42, far: 1.3 }

/** A mop: where it is on the floor, and the end of its handle. */
export const mopAt = (moment: Moment) => {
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
export const scrub = (moment: Moment): Stance => {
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
export type Plunging = Readonly<{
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

/** The same in a basin, which is higher up: the handle leans more, and they bend less. */
const plungingBasinAt = (moment: Moment): Plunging => {
  const how = plungingAt(moment)
  return {
    ...how,
    cup: 0.64 + 0.5 * (how.cup - SHOVED.cup),
    leans: how.leans + 0.35,
    lean: 0.4 * how.lean,
  }
}

/** A plunger held so: where its cup is, and spots up along its handle. */
const heldAt = (moment: Moment, { cup, gives, leans }: Plunging) => {
  const { x } = moment.job ?? { x: 0 }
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
  return { foot, up, grip: up(PLUNGER_HELD.end), gives }
}

/** A plunger: its cup in the bowl or over it, and spots up along its handle. */
export const plungerAt = (moment: Moment) => {
  const held = heldAt(moment, plungingAt(moment))
  const drops: readonly Drop[] = moment.isCalm
    ? []
    : dropsAt(SPLASHES, moment.seconds, PLUNGES_IN, held.foot)
  return { ...held, drops }
}

/** The same in a basin, where no water is seen to fly about. */
export const plungerInBasinAt = (moment: Moment) =>
  heldAt(moment, plungingBasinAt(moment))

const plungeWith = (moment: Moment, how: Plunging): Stance => {
  const { up } = heldAt(moment, how)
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

/** Over a toilet with a plunger, which gets stuck and comes loose with a pop. */
export const plunge = (moment: Moment): Stance =>
  plungeWith(moment, plungingAt(moment))

/** The same at a basin, for a ring that went down its drain. */
export const plungeBasin = (moment: Moment): Stance =>
  plungeWith(moment, plungingBasinAt(moment))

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
export const feedAt = (moment: Moment) => {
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
    const y = lerp(ready.y, log.y, smooth(at / 0.12))
    // With a last push it goes all the way in by itself.
    const slides = 0.6 * smooth((at - 0.3) / 0.1)
    const end = lerp(ready.off, log.off, pushed) + LOG.held - slides
    return {
      kind: "log" as const,
      foot: spot(Math.max(end - LOG.long, -LOG.deep), y),
      grip: spot(end, y),
      lean: lerp(0.45, log.lean, pushed * back),
      hand: spot(
        lerp(ready.off, log.off, pushed * back),
        lerp(ready.y, y, back),
      ),
    }
  }
  // It is levelled before it goes in, and comes up only once it is out: there is
  // iron and a rail over the door.
  const level = smooth((at - 0.5) / 0.08) * smooth((1 - at) / 0.08)
  const reach = smooth((at - 0.555) / 0.08) * smooth((0.945 - at) / 0.08)
  const stir = reach * Math.sin(2 * Math.PI * 6 * at)
  const poke = reach * Math.sin(2 * Math.PI * 4 * at)
  const pitch = lerp(POKER.up, -0.16, level)
  const y = lerp(ready.y, poker.y, level)
  const off = lerp(ready.off, poker.off + 0.04 * poke, reach)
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
    lean: lerp(0.45, poker.lean, reach),
  }
}

/**
 * Crouched before a stove, with a hand on the knee: a log goes in, and then a poker
 * stirs the embers.
 */
export const feedFire = (moment: Moment): Stance => {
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
export const dusterAt = (moment: Moment) => {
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
export const sweep = (moment: Moment): Stance => {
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
  return at < 0.54
    ? smooth(at / 0.55)
    : Math.max(0, 1 - ((at - 0.62) / 0.16) ** 2)
}

export const hammerAt = (moment: Moment) => {
  const { down, raised } = BLOW
  const share = raisedAt(moment)
  const hand = lerpSpot(down.hand, raised.hand, share)
  const up = lerp(down.up, raised.up, share)
  // Out to the side while it is up, clear of their head
  const aside = lerp(0.06, -0.1, share)
  const along = (far: number): OwnSpot => ({
    x: hand.x + (far / HAMMER.long) * aside,
    y: hand.y + far * Math.sin(up),
    z: hand.z + far * Math.cos(up),
  })
  return { hand, foot: along(HAMMER.long), grip: along(-HAMMER.behind) }
}

/** Down on their knees at a board, with one hand on it and a hammer in the other. */
export const repair = (moment: Moment): Stance => {
  const { hand } = hammerAt(moment)
  const raised = raisedAt(moment)
  const body = {
    lean: lerp(0.8, 0.62, raised),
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

/** Every so many seconds a blow lands on junk, as the rules have it. */
const SMASHES_IN = CONFIG.cellar.hitEvery / CONFIG.stepsPerSecond
/** How near and how far a sledgehammer lands, and how high up. */
const SLEDGE = { near: 0.62, far: 0.95, high: 0.46, long: 0.78 }
/** Where the upper hand has it, and which way it goes on from there, at a blow and over the shoulder. */
const SMASH = {
  down: { hand: { x: -0.05, y: 0.56, z: 0.36 } },
  raised: {
    hand: { x: -0.24, y: 0.72, z: 0.24 },
    head: { x: -0.62, y: 1.32, z: -0.02 },
  },
}

/**
 * How far a sledgehammer is raised, from 0 to 1. It lands as the time of a blow begins, and
 * lies there for a moment. Then it goes up, and comes down ever faster.
 */
const heavedAt = ({ seconds, isCalm }: Moment) => {
  const at = isCalm ? 0 : (seconds / SMASHES_IN) % 1
  return at < 0.54
    ? smooth((at - 0.08) / 0.46)
    : Math.max(0, 1 - ((at - 0.54) / 0.46) ** 1.4)
}

export const sledgeAt = (moment: Moment) => {
  const share = heavedAt(moment)
  const spot = moment.job ?? AHEAD
  const { near, far, long } = SLEDGE
  const lands = {
    x: Math.min(0.2, Math.max(-0.2, spot.x)),
    y: spot.y ?? SLEDGE.high,
    z: Math.min(far, Math.max(near, spot.z)),
  }
  const hand = lerpSpot(SMASH.down.hand, SMASH.raised.hand, share)
  // In an arc out to the side, clear of their head
  const arc = Math.sin(Math.PI * share)
  const head = lerpSpot(lands, SMASH.raised.head, share)
  const foot = { ...head, x: head.x - 0.16 * arc, y: head.y + 0.1 * arc }
  const along = Math.hypot(foot.x - hand.x, foot.y - hand.y, foot.z - hand.z)
  return {
    ...{ hand, foot, share },
    lower: lerpSpot(hand, foot, -0.13 / along),
    grip: lerpSpot(foot, hand, Math.max(long, along + 0.18) / along),
  }
}

/** Both hands at a sledgehammer, with all their weight in each blow. */
export const smash = (moment: Moment): Stance => {
  const { hand, lower, share } = sledgeAt(moment)
  const body = {
    lean: lerp(0.4, -0.08, share),
    twist: lerp(0.1, -0.4, share),
    ...{ roll: 0, rise: lerp(-0.07, 0, share) },
  }
  return {
    ...standing(),
    arms: bothArms(body, (side) => (side === "right" ? hand : lower), 0.8),
    legs: braced(0.11),
    body,
    head: { turn: 0.5 * -body.twist, nod: 0.1 - 0.5 * body.lean, tilt: 0 },
    face: {
      eyes: lerp(0.55, 1, share),
      brows: lerp(-0.5, 0.2, share),
      worry: -0.5,
      smile: lerp(-0.4, 0.5, share),
      open: lerp(0.3, 0.1, share),
    },
  }
}

/** Over the bed with both hands on the quilt, which go apart and together. */
export const makeBed = (moment: Moment): Stance => {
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
export const refill = (moment: Moment): Stance => {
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

/** Every so many seconds a knife comes down on a board, */
const CHOPS_IN = 0.3
/** and after so many times whoever has it pushes on what is cut, for as long as two. */
const CHOPS = 8
/** How high its edge is on the board, and how far it goes up. */
const KNIFE = { low: 0.735, up: 0.075, ahead: 0.5, long: 0.27 }

/** How far a knife is up, from 0 to 1, and how far along the board it is. */
const choppingAt = ({ seconds, isCalm }: Moment) => {
  if (isCalm) return { up: 0.4, along: 0 }
  const at = (seconds / CHOPS_IN) % (CHOPS + 2)
  if (at >= CHOPS) return { up: 0.15, along: 1 - (at - CHOPS) / 2 }
  return { up: Math.abs(Math.cos(Math.PI * at)), along: at / CHOPS }
}

/** A knife: its point on the board, and the end of its handle. */
export const knifeAt = (moment: Moment) => {
  const { up, along } = choppingAt(moment)
  const { low, ahead, long } = KNIFE
  const x = 0.07 - 0.14 * along
  const foot = { x, y: low + 0.01, z: ahead + 0.1 }
  const hand = { x: x - 0.03, y: low + 0.035 + KNIFE.up * up, z: ahead - 0.1 }
  const far = Math.hypot(foot.x - hand.x, foot.y - hand.y, foot.z - hand.z)
  return { hand, foot, grip: lerpSpot(foot, hand, long / far) }
}

/** At a counter, with a knife that goes up and down, and what is to be cut in the other hand. */
export const chop = (moment: Moment): Stance => {
  const { hand } = knifeAt(moment)
  const { up } = choppingAt(moment)
  const body = { lean: 0.24, twist: 0.05, roll: 0, rise: 0 }
  return {
    ...standing(),
    arms: bothArms(
      body,
      (side) =>
        side === "right"
          ? hand
          : { x: hand.x + 0.17, y: KNIFE.low + 0.04, z: KNIFE.ahead - 0.03 },
      0.8,
    ),
    legs: braced(0.07),
    body,
    head: { turn: 0, nod: 0.12 + 0.03 * up, tilt: 0 },
    face: { eyes: 0.8, brows: -0.1, worry: -0.2, smile: 0.3, open: 0 },
  }
}

/** Over a pan: one hand on its handle, and the other goes round in it. */
export const fry = (moment: Moment): Stance => {
  const [round, along] = [sway(moment, 1.1), sway(moment, 1.1, Math.PI / 2)]
  const body = { lean: 0.2, twist: 0.04 * round, roll: 0, rise: 0 }
  return {
    ...standing(),
    arms: {
      left: armTo(body, "left", { x: 0.14, y: 0.82, z: 0.38 }, 0.7),
      right: armTo(
        body,
        "right",
        { x: -0.06 + 0.05 * round, y: 0.88, z: 0.42 + 0.04 * along },
        0.7,
      ),
    },
    legs: braced(0.05),
    body,
    head: { turn: 0.05 * round, nod: 0.14, tilt: 0.04 * along },
    face: { eyes: 0.9, brows: 0.2, worry: 0, smile: 0.5, open: 0 },
  }
}

/** Bent down to something on the floor, slowly, with a hand on the back. */
export const stoop = (moment: Moment): Stance => {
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

/** Something in someone's hands, in their own space, from its foot up. */
type Held = Readonly<{ foot: OwnSpot; grip: OwnSpot }>

export type ToolKind =
  "mop" | "plunger" | "duster" | "hammer" | "sledge" | "log" | "poker" | "knife"
export type Tool = Held &
  Readonly<{
    kind: ToolKind
    /** How far its foot is squashed, up to 1, or stretched, down to -1. */
    gives?: number
    /** Water that it throws about. */
    drops?: readonly Drop[]
  }>
