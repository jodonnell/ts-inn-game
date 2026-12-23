import { chance } from "./life"
import { smooth } from "./poses"
import { type Leg, type Side } from "./stance"

/*
 * How the goose holds itself. Sizes are in tiles and angles in radians, both in
 * its own space: ahead is where its breast points, and aside is to its left.
 */

export type GooseStance = Readonly<{
  /** Its body: higher, breast up, turned to its left, over to its right, and aside. */
  rise: number
  pitch: number
  yaw: number
  roll: number
  bodyAside: number
  /** Where its head is. Its body moves under it without taking it along. */
  headAhead: number
  headUp: number
  headAside: number
  /** Its head: turned to its left, beak down, and over to its right. */
  turn: number
  nod: number
  tilt: number
  /** How far its neck leans forward where it starts, and where it ends. */
  neckOut: number
  neckIn: number
  /** From 0, shut, to 1. */
  gape: number
  eyes: number
  tailUp: number
  tailAside: number
  /** Its wings: from 0, folded, to 1, spread. */
  open: number
  /** Then: up, the outer half further up, and the front edge up. */
  lift: number
  tip: number
  cup: number
  legs: Readonly<Record<Side, Leg>>
}>

type Upper = Omit<GooseStance, "legs">

const UPRIGHT: Upper = {
  ...{ rise: 0, pitch: 0.12, yaw: 0, roll: 0, bodyAside: 0 },
  ...{ headAhead: 0.2, headUp: 0.56, headAside: 0 },
  ...{ turn: 0, nod: 0.06, tilt: 0, neckOut: 0.75, neckIn: 0.1 },
  ...{ gape: 0, eyes: 1, tailUp: 0, tailAside: 0 },
  ...{ open: 0, lift: 0, tip: 0, cup: 0 },
}

export const gooseStanding = (): GooseStance => ({
  ...UPRIGHT,
  legs: {
    left: { ahead: 0, up: 0, toes: 0 },
    right: { ahead: 0, up: 0, toes: 0 },
  },
})

/** What it does with all but its feet, which only go by how fast it goes. */
export const GOOSE_MOODS = ["calm", "flee", "hiss", "honk"] as const
export type GooseMood = (typeof GOOSE_MOODS)[number]

export type GooseDoing = Readonly<{
  mood: GooseMood
  /** How many tiles it has come, ever. */
  walked: number
  /** How fast it goes, in tiles a second: 0 if it stands. */
  pace: number
  /** How far to its left somebody is whom it looks at, if it does. */
  towards: number | null
}>

/** A mood at one moment. */
type Moment = Readonly<{
  /** For how many seconds it has been in this mood. */
  since: number
  seconds: number
  isCalm: boolean
  towards: number | null
}>

const PARTS = Object.keys(UPRIGHT) as (keyof Upper)[]

/** From -1 to 1 and back, so many times a second. */
const sway = (
  { seconds, isCalm }: Pick<Moment, "seconds" | "isCalm">,
  perSecond: number,
  late = 0,
) => (isCalm ? 0 : Math.sin(2 * Math.PI * (seconds * perSecond - late)))

const within = (most: number, angle: number) =>
  Math.min(most, Math.max(-most, angle))
/** Where its neck starts, ahead of its middle. */
const NECK_FROM = 0.11
/** As far as its head turns, and its neck when it reaches for somebody. */
const TURNS = { head: 1.9, neck: 1.1 }
/** How often it honks, how long one takes, and when its beak is open widest. */
const HONK = { every: 0.72, lasts: 0.44, widest: 0.13 }
/** How often it goes for somebody while it hisses. */
const LUNGE = 1.7

const looksAt = ({ towards }: Moment) => within(TURNS.head, towards ?? 0)

const MOODS: Readonly<Record<GooseMood, (moment: Moment) => Upper>> = {
  calm: (moment) => ({ ...UPRIGHT, turn: looksAt(moment) }),

  flee(moment) {
    const beat = 3.6
    const flap = sway(moment, beat)
    return {
      ...UPRIGHT,
      ...{ rise: 0.012 - 0.018 * flap, pitch: -0.04 },
      ...{ headAhead: 0.36, headUp: 0.47 + 0.012 * flap },
      headAside: 0.02 * sway(moment, 1.3),
      ...{ nod: 0.1, neckOut: 0.95, neckIn: 1.05 },
      ...{ gape: 0.4 + 0.25 * sway(moment, 2.1), tailUp: 0.35 },
      tailAside: 0.25 * sway(moment, 5),
      ...{ open: 0.68, lift: 0.45 + 0.62 * flap, cup: 0.2 },
      // The outer half comes after
      tip: 0.55 * sway(moment, beat, 0.2),
    }
  },

  hiss(moment) {
    const way = within(TURNS.neck, moment.towards ?? 0)
    const into = (moment.since % LUNGE) / LUNGE
    const lunge = moment.isCalm
      ? 0
      : smooth(into / 0.12) * smooth((0.6 - into) / 0.4)
    // From side to side, like a snake
    const aim = way + 0.13 * sway(moment, 0.9)
    const reach = 0.29 + 0.07 * lunge
    return {
      ...UPRIGHT,
      ...{ rise: -0.015, pitch: -0.13 - 0.05 * lunge, yaw: 0.35 * way },
      headAhead: NECK_FROM + reach * Math.cos(aim),
      headAside: reach * Math.sin(aim),
      headUp: 0.27 + 0.012 * sway(moment, 0.6) - 0.02 * lunge,
      ...{ turn: way, nod: -0.08, neckOut: 1.25, neckIn: 1.75 },
      gape: 0.8 + 0.2 * lunge,
      ...{ tailUp: 0.2, tailAside: 0.1 * sway(moment, 6) },
      open: 1,
      lift: 0.5 + 0.16 * lunge + 0.035 * sway(moment, 7),
      ...{ tip: 0.12, cup: 1.2 },
    }
  },

  honk(moment) {
    const into = moment.since % HONK.every
    const honks = moment.isCalm
      ? 0.7
      : smooth(into / HONK.widest) *
        smooth((HONK.lasts - into) / (HONK.lasts - HONK.widest))
    return {
      ...UPRIGHT,
      ...{ rise: 0.008 * honks, pitch: 0.2 + 0.08 * honks },
      headAhead: 0.15 + 0.05 * honks,
      headUp: 0.6 + 0.055 * honks,
      ...{ turn: looksAt(moment), nod: 0.02 - 0.5 * honks },
      ...{ neckOut: 0.35, neckIn: 0.05 + 0.2 * honks },
      ...{ gape: honks, eyes: 1 - 0.3 * honks },
      ...{ tailUp: 0.4 * honks, open: 0.24 * honks, lift: 0.3 },
    }
  },
}

/** How often each comes that a goose does by itself, in seconds. */
const LOOK = { every: 1.5, takes: 0.12 }
const BLINK = { every: 2.6, lasts: 0.16 }
const WAG = { every: 4.3, lasts: 0.9 }
const SHRUG = { every: 9, lasts: 0.8 }
const BREATHS = 0.4

/** What a goose does that has nothing else to do, to be added to how it stands. */
const idleAt = (rhythm: number, seconds: number) => {
  /** Which time it is, and for how long it has been going on. */
  const turnOf = ({ every }: { every: number }, what: number) => {
    const turn = Math.floor(seconds / every)
    const from = chance(rhythm, turn, what) * 0.6 * every
    return { turn, into: seconds - turn * every - from }
  }
  /** From 0 to 1 and back to 0 again. */
  const once = (into: number, lasts: number) =>
    smooth((3 * into) / lasts) * smooth((3 * (lasts - into)) / lasts)

  const look = turnOf(LOOK, 10)
  const looksTo = (turn: number) => {
    const way = 2 * chance(rhythm, turn, 11) - 1
    // Now and then it looks ahead.
    return Math.abs(way) < 0.25 ? 0 : 1.35 * way
  }
  const [from, to] = [looksTo(look.turn - 1), looksTo(look.turn)]
  const turn = from + (to - from) * smooth(look.into / LOOK.takes)
  const wag = turnOf(WAG, 12)
  const wags = once(wag.into, WAG.lasts)
  const shrugs = once(turnOf(SHRUG, 13).into, SHRUG.lasts)
  const breath = Math.sin(2 * Math.PI * seconds * BREATHS)
  return {
    // With its head a little over, as an eye of a goose is on the side of it
    ...{ turn, tilt: 0.16 * turn, headUp: 0.018 * Math.abs(turn) },
    ...{ rise: 0.003 * breath + 0.008 * shrugs, pitch: 0.012 * breath },
    ...{ tailAside: 0.4 * wags * Math.sin(2 * Math.PI * 5 * wag.into) },
    ...{ tailUp: 0.2 * wags, open: 0.17 * shrugs },
    eyes: -once(turnOf(BLINK, 14).into, BLINK.lasts),
  } satisfies Partial<Upper>
}

/** How far ahead of its middle and behind it a foot is on the floor. */
const STEP = { walks: 0.075, runs: 0.115 }
/** Over how many tiles a second it goes from waddling to running. */
const RUNS = { from: 1.2, to: 3.5 }

/** How far it gets with a step of each foot, at so many tiles a second. */
const strideOf = (pace: number) => 0.24 + 0.15 * pace

/** Its feet, and how it rolls, after so many strides at this pace. */
const waddleAt = (strides: number, pace: number) => {
  const running = smooth((pace - RUNS.from) / (RUNS.to - RUNS.from))
  const step = STEP.walks + (STEP.runs - STEP.walks) * running
  const down = Math.min(0.75, (2 * step) / strideOf(pace))
  // At whole numbers the left foot is halfway through its step.
  const legAt = (at: number): Leg => {
    const through = at + down / 2 - Math.floor(at + down / 2)
    if (through < down) {
      return { ahead: step * (1 - (2 * through) / down), up: 0, toes: 0 }
    }
    const swing = (through - down) / (1 - down)
    const lifted = Math.sin(Math.PI * swing)
    return {
      ahead: -step * Math.cos(Math.PI * swing),
      up: (0.045 + 0.025 * running) * lifted,
      toes: lifted * (0.9 - 1.3 * swing),
    }
  }
  // Over the left foot at 1, and over the right one at -1
  const over = Math.cos(2 * Math.PI * strides)
  return {
    legs: { left: legAt(strides), right: legAt(strides + 0.5) },
    sway: {
      roll: -(0.17 - 0.04 * running) * over,
      bodyAside: 0.022 * over,
      yaw: -0.13 * Math.sin(2 * Math.PI * strides),
      rise: 0.008 * (1 + running) * Math.cos(4 * Math.PI * strides),
      tailAside: 0.22 * over,
    } satisfies Partial<Upper>,
  }
}

/** How many seconds it takes to go into another mood, and to get going. */
const SETTLE = 0.24
const GET_GOING = 0.2
/** Who jumps further than this between two pictures didn't walk there. */
const JUMP = 1

const add = (to: Upper, more: Partial<Upper>, share: number): Upper => {
  const sum: Record<keyof Upper, number> = { ...to }
  for (const part of PARTS) sum[part] += share * (more[part] ?? 0)
  return sum
}

/**
 * A goose with this rhythm: how it holds itself in the picture of this time. It
 * has to be asked for every picture, as it goes on from the one before.
 */
export const createGooseActor = (rhythm: number) => {
  /** No two geese start at the same point. */
  const ahead = 60 * chance(rhythm, 0, 0)
  /** How much of each mood there is, from 0 to 1, and when it began. */
  const share = { calm: 0, flee: 0, hiss: 0, honk: 0 }
  const began = { calm: 0, flee: 0, hiss: 0, honk: 0 }
  let mood: GooseMood | null = null
  let last = -Infinity
  let before = 0
  let strides = 0
  let going = 0
  /** Of its last steps, for while it comes to a stand. */
  let pace = 0

  return (doing: GooseDoing, seconds: number, isCalm: boolean): GooseStance => {
    // Time can jump, as when another window's game is picked up again.
    const passed = mood === null || seconds < last ? Infinity : seconds - last
    if (doing.mood !== mood || passed === Infinity) began[doing.mood] = seconds
    mood = doing.mood
    last = seconds
    const towards = (from: number, to: 0 | 1, takes: number) =>
      to
        ? Math.min(1, from + passed / takes)
        : Math.max(0, from - passed / takes)
    for (const each of GOOSE_MOODS) {
      share[each] = towards(share[each], each === mood ? 1 : 0, SETTLE)
    }

    const come = doing.walked - before
    before = doing.walked
    if (doing.pace > 0) {
      pace = doing.pace
      if (going === 0) strides = 0
      else if (Math.abs(come) < JUMP) strides += come / strideOf(pace)
    }
    going = towards(going, doing.pace > 0 ? 1 : 0, GET_GOING)
    const moving = smooth(going)

    const now = seconds + ahead
    const total = GOOSE_MOODS.reduce(
      (sum, each) => sum + smooth(share[each]),
      0,
    )
    const upper: Record<keyof Upper, number> = { ...UPRIGHT }
    for (const part of PARTS) upper[part] = 0
    for (const each of GOOSE_MOODS) {
      const part = smooth(share[each]) / total
      if (part === 0) continue
      const held = MOODS[each]({
        ...{ since: seconds - began[each], seconds: now, isCalm },
        towards: doing.towards,
      })
      for (const name of PARTS) upper[name] += part * held[name]
    }

    let held: Upper = upper
    if (!isCalm) {
      const { turn, tilt, ...idle } = idleAt(rhythm, now)
      const rest = smooth(share.calm) / total
      held = add(held, idle, rest * (1 - moving))
      const isFree = doing.towards === null ? 1 : 0
      held = add(held, { turn, tilt }, rest * (1 - moving) * isFree)
    }
    const { legs } = gooseStanding()
    if (moving === 0) return { ...held, legs }

    const waddle = waddleAt(strides, pace)
    if (!isCalm) held = add(held, waddle.sway, moving)
    const legAt = (side: Side): Leg => {
      const { ahead, up, toes } = waddle.legs[side]
      return { ahead: ahead * moving, up: up * moving, toes: toes * moving }
    }
    return { ...held, legs: { left: legAt("left"), right: legAt("right") } }
  }
}
