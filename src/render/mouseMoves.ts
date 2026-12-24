import {
  add,
  createMoods,
  createStrides,
  footAt,
  once,
  sway,
  timeOf,
  within,
  type Moment,
} from "./animalMoves"
import { smooth } from "./easing"
import { chance } from "./life"
import { signOf, type Leg } from "./stance"

/*
 * How the mouse holds itself, and moves. Sizes are in tiles and angles in radians,
 * both in its own space: ahead is where it runs to, and aside is to its left.
 */

export const PAWS = ["leftFore", "rightFore", "leftHind", "rightHind"] as const
export type Paw = (typeof PAWS)[number]
/** From where it is on a mouse that stands. `aside` is away from its middle. */
type PawStance = Leg & Readonly<{ aside: number }>

/** Between how many joints its tail bends. */
export const TAIL_PARTS = 6

type Shown = Readonly<{
  /** Its body: higher, breast up, turned to its left, over to its right, and aside. */
  rise: number
  pitch: number
  yaw: number
  roll: number
  bodyAside: number
  /** How long it is. It gets thinner for it. */
  stretch: number
  /** Where its head is, whatever its body does. */
  headAhead: number
  headUp: number
  headAside: number
  /** Its head: turned to its left, nose down, and over to its right. */
  turn: number
  nod: number
  tilt: number
  /** From 0, up, to 1, flat on its head. */
  ears: number
  /** From 0, shut, to 1, and wide open above it. */
  eyes: number
  /** Its nose and whiskers: from -1, down, to 1, up. */
  twitch: number
  /** How far its tail is off the floor at the tip: from 0 to 1. */
  tailUp: number
}>

export type MouseStance = Shown &
  Readonly<{
    /** How far to its left each part of its tail points, from straight behind. */
    tail: readonly number[]
    paws: Readonly<Record<Paw, PawStance>>
  }>

/** All that a mood says, with what its paws and its tail are worked out from. */
type Upper = Shown &
  Readonly<{
    foreAhead: number
    foreUp: number
    foreIn: number
    /** How much higher its left forepaw is than both are, and its right one lower. */
    rub: number
    hindAhead: number
    /** How far its tail goes from side to side: as it runs, and as it sits. */
    lash: number
    sweep: number
    curl: number
  }>

const SHOWN: Shown = {
  ...{ rise: 0, pitch: 0, yaw: 0, roll: 0, bodyAside: 0, stretch: 1 },
  ...{ headAhead: 0.15, headUp: 0.2, headAside: 0 },
  ...{ turn: 0, nod: 0.05, tilt: 0 },
  ...{ ears: 0.1, eyes: 1, twitch: 0, tailUp: 0.3 },
}
const SHOWN_PARTS = Object.keys(SHOWN) as (keyof Shown)[]
const UPRIGHT: Upper = {
  ...SHOWN,
  ...{ foreAhead: 0, foreUp: 0, foreIn: 0, rub: 0, hindAhead: 0 },
  ...{ lash: 0, sweep: 0.12, curl: 0.3 },
}

/** What it does with its body, its tail and its paws at one moment. */
const stanceOf = (
  upper: Upper,
  tail: readonly number[],
  steps: Readonly<Record<Paw, Leg>> | null,
): MouseStance => {
  const { foreAhead, foreUp, foreIn, rub, hindAhead } = upper
  const shown = Object.fromEntries(
    SHOWN_PARTS.map((part) => [part, upper[part]]),
  ) as Shown
  const pawAt = (paw: Paw): PawStance => {
    const isFore = paw === "leftFore" || paw === "rightFore"
    const sign = signOf(paw.startsWith("left") ? "left" : "right")
    const { ahead, up, toes } = steps?.[paw] ?? { ahead: 0, up: 0, toes: 0 }
    return {
      ahead: ahead + (isFore ? foreAhead : hindAhead),
      up: up + (isFore ? Math.max(0, foreUp + sign * rub) : 0),
      ...{ toes, aside: isFore ? -foreIn : 0 },
    }
  }
  const paws = Object.fromEntries(
    PAWS.map((paw) => [paw, pawAt(paw)]),
  ) as Record<Paw, PawStance>
  return { ...shown, tail, paws }
}

export const mouseStanding = (): MouseStance =>
  stanceOf(UPRIGHT, new Array<number>(TAIL_PARTS).fill(0), null)

export const MOUSE_MOODS = ["scurry", "flee", "sit", "freeze"] as const
export type MouseMood = (typeof MOUSE_MOODS)[number]

export type MouseDoing = Readonly<{
  /** It only sits and freezes while it stands: going somewhere, it scurries. */
  mood: MouseMood
  /** How many tiles it has come, ever. */
  walked: number
  /** How fast it goes, in tiles a second: 0 if it stands. */
  pace: number
  /** Which way it is drawn, in radians from south, to the east: its tail follows. */
  heading: number
  /** How far to its left somebody is whom it looks at, if it does. */
  towards: number | null
}>

/** As far as its head turns. */
const TURNS = 1.4
const looksAt = ({ towards }: Moment) => within(TURNS, towards ?? 0)

const MOODS: Readonly<Record<MouseMood, (moment: Moment) => Upper>> = {
  scurry: () => ({ ...UPRIGHT, rise: -0.008, lash: 0.5 }),

  flee: () => ({
    ...UPRIGHT,
    ...{ headAhead: 0.2, headUp: 0.18, nod: -0.05, stretch: 1.1 },
    ...{ ears: 1, eyes: 1.3, tailUp: 0.9, lash: 0.35, sweep: 0, curl: 0 },
  }),

  sit: (moment) => ({
    ...UPRIGHT,
    ...{ rise: 0.01, pitch: 1.05, stretch: 0.95 },
    ...{ headAhead: 0.02, headUp: 0.36, turn: looksAt(moment), nod: 0.08 },
    ...{ ears: 0, tailUp: 0, sweep: 0.25, curl: 1.2 },
    ...{ foreAhead: 0.045, foreUp: 0.17, foreIn: 0.02, hindAhead: 0.07 },
  }),

  freeze(moment) {
    const tremble = sway(moment, 17)
    return {
      ...UPRIGHT,
      ...{ bodyAside: 0.006 * tremble, headAside: 0.004 * tremble },
      ...{ headAhead: 0.12, headUp: 0.235, turn: looksAt(moment), nod: 0 },
      ...{ ears: 0, eyes: 1.35, tailUp: 0.8, sweep: 0, curl: 0 },
      // With one paw still in the air
      ...{ foreUp: 0.035, rub: 0.035 },
    }
  },
}

/** How often each comes that a mouse does by itself, in seconds. */
const LOOK = { every: 1.3, takes: 0.1 }
const BLINK = { every: 2.3, lasts: 0.14 }
const SNIFF = { every: 1.2, lasts: 0.8 }
const WASH = { every: 7, lasts: 2.4 }

/** What a mouse does that has nothing else to do, to be added to how it is. */
const idleAt = (rhythm: number, seconds: number) => {
  const look = timeOf(rhythm, seconds, LOOK.every, 20)
  const looksTo = (turn: number) => {
    const way = 2 * chance(rhythm, turn, 21) - 1
    return Math.abs(way) < 0.25 ? 0 : 1.1 * way
  }
  const [from, to] = [looksTo(look.turn - 1), looksTo(look.turn)]
  const turn = from + (to - from) * smooth(look.into / LOOK.takes)
  const sniff = timeOf(rhythm, seconds, SNIFF.every, 22).into
  const blink = timeOf(rhythm, seconds, BLINK.every, 23).into
  return {
    looks: { turn, tilt: 0.12 * turn } satisfies Partial<Upper>,
    always: {
      twitch: once(sniff, SNIFF.lasts) * Math.sin(2 * Math.PI * 8 * sniff),
      eyes: -once(blink, BLINK.lasts),
      rise: 0.003 * Math.sin(2 * Math.PI * 1.3 * seconds),
    } satisfies Partial<Upper>,
  }
}

/** How much it washes its face just now, from 0 to 1, and what it does for it. */
const washAt = (rhythm: number, seconds: number) => {
  const { into } = timeOf(rhythm, seconds, WASH.every, 24)
  const round = 2 * Math.PI * 3.5 * into
  return {
    washes: once(into, WASH.lasts),
    moves: {
      ...{ foreUp: 0.09 + 0.022 * Math.sin(round), foreAhead: 0.055 },
      ...{ rub: 0.016 * Math.cos(round), eyes: -0.75 },
      ...{ nod: 0.3 + 0.08 * Math.sin(round), tilt: 0.12 * Math.cos(round) },
    } satisfies Partial<Upper>,
  }
}

/**
 * How it goes. In a scurry a forepaw goes with the hind paw on its other side.
 * In leaps both hind paws push off, and then both forepaws land.
 */
const GAITS = {
  scurry: {
    ...{ step: 0.065, lift: 0.045 },
    stride: (pace: number) => 0.2 + 0.08 * pace,
    late: { leftFore: 0, rightHind: 0, rightFore: 0.5, leftHind: 0.5 },
  },
  leap: {
    ...{ step: 0.11, lift: 0.08 },
    stride: (pace: number) => 0.45 + 0.12 * pace,
    late: { leftHind: 0, rightHind: 0.05, leftFore: 0.5, rightFore: 0.55 },
  },
} as const
type Gait = (typeof GAITS)[keyof typeof GAITS]
const between = (from: number, to: number, share: number) =>
  from + (to - from) * share

const pawIn = ({ step, lift, stride, late }: Gait, paw: Paw) => {
  return (strides: number, pace: number) =>
    footAt(strides - late[paw], {
      ...{ step, lift, down: Math.min(0.6, (2 * step) / stride(pace)) },
    })
}

/** How its body goes along with its paws. */
const swayAt = (strides: number, leaps: number): Partial<Upper> => {
  const round = 2 * Math.PI * strides
  const scurries = 1 - leaps
  return {
    // It is longest between its hind paws and its forepaws.
    rise: leaps * 0.035 * (1 + Math.sin(round)),
    stretch: leaps * 0.15 * Math.sin(round),
    pitch: leaps * 0.2 * Math.sin(round + 0.7),
    headUp:
      leaps * 0.03 * (1 + Math.sin(round)) +
      scurries * 0.005 * Math.cos(2 * round),
    headAhead: leaps * 0.025 * Math.sin(round),
    yaw: scurries * 0.1 * Math.sin(round),
    roll: scurries * 0.06 * Math.cos(round),
  }
}

/** How long each part of its tail takes to come round after the one before. */
const LAG = 0.045
/** As far as its tail bends where it starts, and from one part to the next. */
const BENDS = { first: 1.2, next: 0.9 }

/** Where the parts of its tail point, which follow it as it turns. */
const createTail = () => {
  let heading = 0
  const parts = new Array<number>(TAIL_PARTS).fill(0)

  return (now: number, passed: number): number[] => {
    // The short way, also where a whole turn starts again
    const turns = (now - heading) / (2 * Math.PI)
    heading += (turns - Math.round(turns)) * 2 * Math.PI
    const share = 1 - Math.exp(-passed / LAG)
    let ahead = heading
    return parts.map((from, i) => {
      const most = i === 0 ? BENDS.first : BENDS.next
      const to = from + (ahead - from) * share
      ahead = parts[i] = ahead + within(most, to - ahead)
      return heading - ahead
    })
  }
}

/** How many seconds it takes to go into another mood. */
const SETTLE = 0.18

/**
 * A mouse with this rhythm: how it holds itself in the picture of this time. It
 * has to be asked for every picture, as it goes on from the one before.
 */
export const createMouseActor = (rhythm: number) => {
  /** No two mice start at the same point. */
  const ahead = 60 * chance(rhythm, 0, 0)
  const inMood = createMoods(MOODS, SETTLE)
  const walk = createStrides()
  const follow = createTail()

  return (doing: MouseDoing, seconds: number, isCalm: boolean): MouseStance => {
    const { towards, heading } = doing
    const isGoing = doing.pace > 0
    const mood = isGoing && doing.mood !== "flee" ? "scurry" : doing.mood
    const now = seconds + ahead
    const { held, passed, partOf } = inMood(mood, seconds, {
      ...{ ahead, isCalm, towards },
    })
    const leaps = partOf("flee")
    const { scurry, leap } = GAITS
    const { strides, pace, moving } = walk(doing, passed, (pace) =>
      between(scurry.stride(pace), leap.stride(pace), leaps),
    )

    let upper: Upper = held
    if (!isCalm) {
      const sits = partOf("sit")
      const rests = (1 - moving) * (sits + partOf("scurry"))
      const { looks, always } = idleAt(rhythm, now)
      const { washes, moves } = washAt(rhythm, now)
      upper = add(upper, always, rests)
      if (towards === null) upper = add(upper, looks, rests * (1 - washes))
      upper = add(upper, moves, sits * washes)
      upper = add(upper, swayAt(strides, leaps), moving)
    }

    const { lash, sweep, curl } = upper
    const tail = follow(heading, passed).map((turned, i) => {
      const far = (i + 1) / TAIL_PARTS
      const waves =
        lash * moving * sway({ seconds: now, isCalm }, 3.2, 0.14 * i) +
        sweep * sway({ seconds: now, isCalm }, 0.45, 0.1 * i)
      return turned + far * (waves + curl * (1 - moving))
    })
    if (moving === 0) return stanceOf(upper, tail, null)

    const stepOf = (paw: Paw): Leg => {
      const [one, other] = [scurry, leap].map((gait) =>
        pawIn(gait, paw)(strides, pace),
      )
      const part = (name: keyof Leg) =>
        moving * between(one[name], other[name], leaps)
      return { ahead: part("ahead"), up: part("up"), toes: part("toes") }
    }
    const steps = Object.fromEntries(
      PAWS.map((paw) => [paw, stepOf(paw)]),
    ) as Record<Paw, Leg>
    return stanceOf(upper, tail, steps)
  }
}
