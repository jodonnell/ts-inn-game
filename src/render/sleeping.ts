import type { ChildLeft, Sleeps, SleepsOn } from "@/src/sim/morningAfter"
import { mix } from "./acting"
import { standing, type Leg, type Stance } from "./stance"

/*
 * How the children sleep all over the inn on the morning after the first day, and get
 * up from it, as plain numbers: no three.js. Lengths are in tiles of a grown-up, as in
 * stance.ts: children.ts makes them as small as they are.
 */

/** Somebody small who isn't on their feet. */
export type Lying = Readonly<{
  stance: Stance
  /** How high their own feet are, and how far ahead of their place. */
  lift: number
  ahead: number
  /** How far they are tipped over onto their front, or below 0 onto their back. */
  tip: number
  /** How much bigger their chest is than ever, and how far their right eye is open. */
  swells: number
  winks: number
}>

/** What a child does in their sleep. */
export type Slumber = Readonly<{
  /** How full of air they are, from 0 to 1. */
  breath: number
  /** How far they have opened one eye, and the other. */
  stirs: readonly [one: number, other: number]
}>

/** How high it is that they sleep on, for one as tall as a grown-up. */
const HEIGHT: Readonly<Record<SleepsOn, number>> = {
  ...{ floor: 0.02, under: 0.02, heap: 0.34, games: 0.02 },
  ...{ desk: 1.42, settee: 0.6, armchair: 0.6, cart: 0.42 },
  ...{ bed: 1.2, chair: 0.02 },
}
/** From their feet to the middle of who lies. */
const MIDDLE = 0.7
/** How high the middle of a body and a head is that lies on its back. */
const THICK = 0.17
/** As the head is so much thicker, it lies higher than the feet by so much. */
const TILT = 0.2
/** A deep breath makes a small chest so much bigger. */
const SWELLS = 0.2

const ASLEEP: Stance["face"] = {
  ...{ eyes: 0, brows: 0, worry: 0, smile: 0.3, open: 0.35 },
}

const bothLegs = (leg: Leg) => ({ left: leg, right: leg })

/** The stance, and how they are tipped, of each way to sleep. */
const lyingBy = (
  sleeps: Sleeps,
  breath: number,
  which: number,
): Omit<Lying, "swells" | "winks"> => {
  const calm = standing()
  const side = which % 2 === 0 ? 1 : -1
  const swell = 0.02 * breath
  const asleep = { ...calm, face: ASLEEP }
  const flat = (tip: number) => ({
    stance: {
      ...asleep,
      // Flung out over whatever is there
      arms: {
        left: { forward: 0.2, out: 1.9 + swell, reach: 0.95, elbow: 0.4 },
        right: { forward: 0.3, out: 0.9 + swell, reach: 0.9, elbow: 0.7 },
      },
      legs: {
        left: { ahead: 0.02, up: 0.02, toes: 0.6 },
        right: { ahead: 0.1, up: 0.1, toes: 0.4 },
      },
      body: { lean: swell, twist: 0, roll: 0.12 * side, rise: 0 },
      head: { turn: 0.5 * side, nod: 0, tilt: 0.12 * side },
    },
    ...{ lift: THICK + swell, ahead: MIDDLE, tip },
  })
  switch (sleeps) {
    case "onBack":
      return flat(-Math.PI / 2 + TILT)
    case "onFront":
      return flat(Math.PI / 2 - TILT)
    case "hangs": {
      const lying = flat(-Math.PI / 2 - 0.55)
      return { ...lying, lift: 0.7, ahead: 0.5 }
    }
    case "sits":
    case "slumps": {
      const over = sleeps === "slumps" ? 0.75 : 0.06
      const rise = -0.27
      return {
        stance: {
          ...asleep,
          arms: {
            left: { forward: over + 0.3, out: 0.25, reach: 0.8, elbow: 0.7 },
            right: { forward: over + 0.35, out: 0.2, reach: 0.8, elbow: 0.7 },
          },
          legs: bothLegs({ ahead: 0.27, up: 0, toes: -0.4 }),
          body: { lean: over + swell, twist: 0, roll: 0.1 * side, rise },
          head: { turn: 0, nod: 0.42 + swell, tilt: 0.3 * side },
        },
        ...{ lift: 0, ahead: -0.1, tip: 0 },
      }
    }
    case "stands":
      return {
        stance: {
          ...asleep,
          body: { lean: 0.12 + swell, twist: 0, roll: 0.08 * side, rise: 0 },
          head: { turn: 0, nod: 0.5 + swell, tilt: 0.25 * side },
        },
        ...{ lift: 0, ahead: 0, tip: 0 },
      }
  }
}

/** With their head up to listen, and a grin, as something is about to happen. */
const stirring = (stance: Stance, share: number, isOnBack: boolean): Stance => {
  const { head, face } = stance
  const nod = isOnBack ? head.nod + 0.4 : head.nod - 0.4
  const listens = {
    ...stance,
    head: { turn: 0.4 * head.turn, nod, tilt: 0.5 * head.tilt },
    face: { ...face, eyes: 1, brows: 0.8, smile: 1, open: 0 },
  }
  return mix(stance, listens, share)
}

/** How a child is held who sleeps, or is so far up from it. */
export const lyingAt = (
  { sleeps, on, up, which }: Pick<ChildLeft, "sleeps" | "on" | "up" | "which">,
  { breath, stirs: [one, other] }: Slumber,
): Lying => {
  const { stance, lift, ahead, tip } = lyingBy(sleeps, breath, which)
  const down = 1 - up
  const stirred = stirring(stance, one, tip < 0)
  return {
    stance: mix(stirred, standing(), up),
    ...{
      lift: down * (lift + HEIGHT[on]),
      ahead: down * ahead,
      tip: down * tip,
      swells: down * SWELLS * breath,
      winks: down * other + up,
    },
  }
}
