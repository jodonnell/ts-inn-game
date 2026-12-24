import { smooth } from "./easing"
import { chance } from "./life"
import type { Leg } from "./stance"

/*
 * How animals go from one mood into another, and count their steps. All of it
 * goes on from the picture before, so it has to be asked for every one.
 */

/** A mood at one moment. */
export type Moment = Readonly<{
  /** For how many seconds it has been in this mood. */
  since: number
  seconds: number
  isCalm: boolean
  /** How far to its left somebody is whom it looks at, if it does. */
  towards: number | null
}>

/** From -1 to 1 and back, so many times a second. */
export const sway = (
  { seconds, isCalm }: Pick<Moment, "seconds" | "isCalm">,
  perSecond: number,
  late = 0,
) => (isCalm ? 0 : Math.sin(2 * Math.PI * (seconds * perSecond - late)))

export const within = (most: number, angle: number) =>
  Math.min(most, Math.max(-most, angle))

/** Nearer to 0 or to 1, which takes so many seconds from the other. */
export const easeTo = (from: number, to: 0 | 1, share: number) =>
  to ? Math.min(1, from + share) : Math.max(0, from - share)

type Numbers<Part extends string> = Readonly<Record<Part, number>>

/** So much more of some of these numbers. */
export const add = <Part extends string>(
  to: Numbers<Part>,
  more: Partial<Numbers<Part>>,
  share: number,
): Numbers<Part> => {
  const sum: Record<Part, number> = { ...to }
  for (const part of Object.keys(more) as Part[]) {
    sum[part] += share * (more[part] ?? 0)
  }
  return sum
}

/** How many seconds it takes to go into another mood, and to get going. */
const SETTLE = 0.24
const GET_GOING = 0.2
/** Who jumps further than this between two pictures didn't walk there. */
const JUMP = 1

/** Goes through moods that run into one another, also halfway. */
export const createMoods = <Mood extends string, Part extends string>(
  moods: Readonly<Record<Mood, (moment: Moment) => Numbers<Part>>>,
  settle = SETTLE,
) => {
  const names = Object.keys(moods) as Mood[]
  const zeros = () =>
    Object.fromEntries(names.map((name) => [name, 0])) as Record<Mood, number>
  /** How much of each mood there is, from 0 to 1, and when it began. */
  const share = zeros()
  const began = zeros()
  let mood: Mood | null = null
  let last = -Infinity

  return (
    next: Mood,
    seconds: number,
    /** `ahead` is how many seconds it is ahead of others in what it repeats. */
    {
      ahead,
      isCalm,
      towards,
    }: Pick<Moment, "isCalm" | "towards"> & Readonly<{ ahead: number }>,
  ) => {
    // Time can jump, as when another window's game is picked up again.
    const passed = mood === null || seconds < last ? Infinity : seconds - last
    if (next !== mood || passed === Infinity) began[next] = seconds
    mood = next
    last = seconds
    for (const name of names) {
      share[name] = easeTo(share[name], name === next ? 1 : 0, passed / settle)
    }
    const total = names.reduce((sum, name) => sum + smooth(share[name]), 0)
    const partOf = (name: Mood) => smooth(share[name]) / total
    const held = {} as Record<Part, number>
    for (const name of names) {
      const part = partOf(name)
      if (part === 0) continue
      const own = moods[name]({
        ...{ since: seconds - began[name], seconds: seconds + ahead },
        ...{ isCalm, towards },
      })
      for (const each of Object.keys(own) as Part[]) {
        held[each] = (held[each] ?? 0) + part * own[each]
      }
    }
    return { held: held as Numbers<Part>, passed, partOf }
  }
}

/** Counts strides as they come, as those of who goes faster are longer. */
export const createStrides = () => {
  let before = 0
  let strides = 0
  let going = 0
  /** Of its last steps, for while it comes to a stand. */
  let last = 0

  return (
    { walked, pace }: Readonly<{ walked: number; pace: number }>,
    passed: number,
    strideOf: (pace: number) => number,
  ) => {
    const come = walked - before
    before = walked
    if (pace > 0) {
      last = pace
      if (going === 0) strides = 0
      else if (Math.abs(come) < JUMP) strides += come / strideOf(pace)
    }
    going = easeTo(going, pace > 0 ? 1 : 0, passed / GET_GOING)
    return { strides, pace: last, moving: smooth(going) }
  }
}

/**
 * A foot at this point of its stride: it goes back on the floor for the share
 * `down` of it, and then ahead through the air, `lift` high. At whole numbers it
 * is halfway through its step.
 */
export const footAt = (
  at: number,
  { step, down, lift }: Readonly<Record<"step" | "down" | "lift", number>>,
): Leg => {
  const through = at + down / 2 - Math.floor(at + down / 2)
  if (through < down) {
    return { ahead: step * (1 - (2 * through) / down), up: 0, toes: 0 }
  }
  const swing = (through - down) / (1 - down)
  const lifted = Math.sin(Math.PI * swing)
  return {
    ahead: -step * Math.cos(Math.PI * swing),
    up: lift * lifted,
    toes: lifted * (0.9 - 1.3 * swing),
  }
}

/**
 * Which time something comes that comes every so many seconds, and for how long
 * it has been going on. `what` tells one such thing from another.
 */
export const timeOf = (
  rhythm: number,
  seconds: number,
  every: number,
  what: number,
) => {
  const turn = Math.floor(seconds / every)
  const from = chance(rhythm, turn, what) * 0.6 * every
  return { turn, into: seconds - turn * every - from }
}

/** From 0 to 1 and back to 0 again, in so many seconds. */
export const once = (into: number, lasts: number) =>
  smooth((3 * into) / lasts) * smooth((3 * (lasts - into)) / lasts)
