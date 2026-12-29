import { chance } from "@/src/outside/combat/sim/yard/chance"
import { isUp } from "@/src/outside/combat/sim/yard/fighters"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { BLOCKS, toWorld } from "@/src/outside/town/sim/map/twisted"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { middleOf, type Point } from "@/src/shared/sim/places"
import { drawnTo } from "./hunters"
import { HUNT } from "./numbers"
import type { SpotterState, TwistedYard } from "./state"

/*
 * The door of the diner locks behind who goes out. The code is in three parts: four signs are
 * painted in one place of the town and four colours in another, which only who walks can see. The pilot
 * has a table that says which digit each sign is in each colour. So neither knows it alone.
 */

export const SIGNS = ["eye", "moon", "hook", "waves", "fork", "star"] as const
export const COLOURS = ["red", "yellow", "green", "blue"] as const
const DIGITS = 9
const LONG = 4

export type Lock = Readonly<{
  /** Where the signs are painted, and where the colours: each in this block. */
  boards: readonly Readonly<{ block: number; isRead: boolean }>[]
  /** By their numbers, in the order of the code. */
  signs: readonly number[]
  colours: readonly number[]
  /** A digit for each colour of each sign, sign by sign. */
  table: readonly number[]
  isOpen: boolean
  /** When a wrong code was given last. */
  wrong?: number
}>

/** So many of the numbers below that, by chance, each no more than once. */
const drawn = (seed: number, what: string, now: number, most: number) => {
  const left = Array.from({ length: most }, (_, i) => i)
  return (many: number) =>
    Array.from(
      { length: many },
      (_, i) =>
        left.splice(chance(seed, `${what} ${i}`, now, left.length), 1)[0],
    )
}

export const freshLock = (seed: number, now: number): Lock => {
  const blocks = drawn(seed, "board", now, BLOCKS.length - 1)(2)
  return {
    // The first is home.
    boards: blocks.map((each) => ({ block: each + 1, isRead: false })),
    signs: drawn(seed, "sign", now, SIGNS.length)(LONG),
    colours: Array.from({ length: LONG }, (_, i) =>
      chance(seed, `colour ${i}`, now, COLOURS.length),
    ),
    table: SIGNS.flatMap((sign) =>
      drawn(
        seed,
        `digit ${sign}`,
        now,
        DIGITS,
      )(COLOURS.length).map((each) => each + 1),
    ),
    isOpen: false,
  }
}

export const digitOf = (
  { table }: Pick<Lock, "table">,
  sign: number,
  colour: number,
): number => table[sign * COLOURS.length + colour]
export const codeOf = (lock: Lock): string =>
  lock.signs.map((sign, i) => digitOf(lock, sign, lock.colours[i])).join("")

export const boardAt = (
  { yard, hunt }: Pick<SpotterState, "yard" | "hunt">,
  i: number,
): Point => {
  const { block } = hunt.lock!.boards[i]
  return toWorld(yard.map, block, BLOCKS[block].enter)
}

const CODE = /^code:([1-9]{4})$/
export const isCode = (choice: string): boolean => CODE.test(choice)
/** What the pilot says to give this code. */
export const codeChoice = (code: string): string => `code:${code}`

/** Whether nobody gets in now. */
export const isLocked = ({ hunt }: Pick<SpotterState, "hunt">): boolean =>
  hunt.lock !== null && !hunt.lock.isOpen
export const isResting = ({ wrong }: Lock, now: number): boolean =>
  wrong !== undefined && now - wrong < HUNT.lock.rests

/** One more step of it, with what the pilot types, if anything. */
export const stepLock = (
  { yard, hunt }: Readonly<{ yard: TwistedYard; hunt: SpotterState["hunt"] }>,
  choice: string | null,
  now: number,
): Readonly<{ yard: TwistedYard; lock: Lock | null }> => {
  const { lock } = hunt
  if (!lock || lock.isOpen) return { yard, lock }
  const [walker] = Object.values(yard.fighters)
  const isAt = (i: number) =>
    isUp(walker) &&
    farBetween(boardAt({ yard, hunt }, i), walker) < HUNT.lock.reads
  const isNew = lock.boards.some(({ isRead }, i) => !isRead && isAt(i))
  const read: Lock = isNew
    ? {
        ...lock,
        boards: lock.boards.map((each, i) => ({
          ...each,
          isRead: each.isRead || isAt(i),
        })),
      }
    : lock
  const code = CODE.exec(choice ?? "")?.[1]
  if (code === undefined || isResting(lock, now)) return { yard, lock: read }
  if (code === codeOf(lock)) return { yard, lock: { ...read, isOpen: true } }
  return {
    yard: drawnTo(yard, middleOf(mapOf(yard.map).home.door), now, {
      ...{ heard: HUNT.lock.heard, isFirst: false, senses: ["hears"] },
    }),
    lock: { ...read, wrong: now },
  }
}
