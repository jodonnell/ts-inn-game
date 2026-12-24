import { smooth } from "./easing"
import type { Stance } from "./stance"

/*
 * What people do without thinking of it: they blink and breathe, and look round
 * or shift their weight when they have nothing else to do. It goes by the
 * picture's time, so it looks the same on every screen.
 */

/** A number for everyone, from their id, that their rhythm goes by. */
export const rhythmOf = (id: string) =>
  [...id].reduce(
    (sum, letter) => Math.imul(sum ^ letter.charCodeAt(0), 0x01000193) >>> 0,
    0x811c9dc5,
  )

/** Anything from 0 to 1, but always the same for these. Whole, so exact. */
export const chance = (rhythm: number, turn: number, what: number) => {
  let mixed = Math.imul(rhythm ^ Math.imul(turn, 0x9e3779b1), 0x85ebca6b) + what
  mixed = Math.imul(mixed ^ (mixed >>> 15), 0x2c1b3c6d)
  mixed = Math.imul(mixed ^ (mixed >>> 12), 0x297a2d39)
  return ((mixed ^ (mixed >>> 15)) >>> 0) / 2 ** 32
}

/** For how many seconds at a time who sits reads their phone, or looks round. */
const READS = 9
/** Whether someone with this rhythm who sits somewhere reads their phone just now. */
export const isReadingAt = (rhythm: number, seconds: number): boolean => {
  const turn = Math.floor(seconds / READS + chance(rhythm, 0, 5))
  // Never for long at a time, and never for long not
  const pair = Math.floor(turn / 2)
  return (turn % 2 === 0) === chance(rhythm, pair, 6) < 0.5
}

/** How often each comes, and how long it takes, in seconds. */
const BLINK = { every: 3.1, lasts: 0.15 }
const LOOK = { every: 6.5, lasts: 2, turns: 0.35 }
const SHIFT = { every: 7.5, takes: 0.9 }
const BREATHS = 0.27
/** They look ahead again in this time when they get busy. */
const BACK = 0.15

/**
 * Someone with this rhythm. It has to be asked for every picture: it gives back
 * the stance with what they do by themselves added to it.
 */
export const createLife = (rhythm: number) => {
  /** Nobody starts at the same point. */
  const ahead = 60 * chance(rhythm, 0, 0)
  /** How much of what one does only at rest there is, from 0 to 1. */
  let rest = 1
  let last = -Infinity

  return (
    stance: Stance,
    isAtRest: boolean,
    seconds: number,
    isCalm: boolean,
  ): Stance => {
    const passed = seconds < last ? Infinity : seconds - last
    last = seconds
    rest = isAtRest
      ? Math.min(1, rest + passed / BACK)
      : Math.max(0, rest - passed / BACK)
    if (isCalm) return stance

    const now = seconds + ahead
    const turnOf = (every: number) => {
      const turn = Math.floor(now / every)
      return { turn, into: now - turn * every }
    }

    const blink = turnOf(BLINK.every)
    const blinks = chance(rhythm, blink.turn, 1) * (BLINK.every - BLINK.lasts)
    const shut = 1 - Math.abs((blink.into - blinks) / (BLINK.lasts / 2) - 1)
    const eyes = stance.face.eyes * (1 - Math.min(1, Math.max(0, 1.6 * shut)))

    const look = turnOf(LOOK.every)
    const looks = chance(rhythm, look.turn, 2) * (LOOK.every - LOOK.lasts)
    const way = 2 * chance(rhythm, look.turn, 3) - 1
    const away =
      smooth((look.into - looks) / 0.35) *
      smooth((looks + LOOK.lasts - look.into) / 0.35)
    // Sometimes they don't.
    const turns =
      Math.abs(way) < 0.3 ? 0 : Math.sign(way) * LOOK.turns + 0.3 * way

    const shift = turnOf(SHIFT.every)
    const leansTo = (turn: number) => 0.07 * (chance(rhythm, turn, 4) - 0.5)
    const from = leansTo(shift.turn - 1)
    const weight =
      from + (leansTo(shift.turn) - from) * smooth(shift.into / SHIFT.takes)

    const breath = Math.sin(2 * Math.PI * now * BREATHS)
    const { arms, body, head, face } = stance
    return {
      ...stance,
      arms: {
        left: { ...arms.left, out: arms.left.out + 0.012 * breath },
        right: { ...arms.right, out: arms.right.out + 0.012 * breath },
      },
      body: {
        ...body,
        lean: body.lean - 0.011 * breath,
        roll: body.roll + rest * weight,
      },
      head: {
        turn: head.turn + rest * turns * away,
        nod: head.nod + 0.008 * breath,
        tilt: head.tilt - 0.7 * rest * weight,
      },
      face: { ...face, eyes },
    }
  }
}
