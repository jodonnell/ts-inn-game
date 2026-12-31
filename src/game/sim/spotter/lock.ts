import { isUp } from "@/src/outside/combat/sim/yard/fighters"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { BLOCKS, toWorld, type Block } from "@/src/outside/town/sim/map/twisted"
import { TILE } from "@/src/outside/town/sim/place"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { middleOf, type Point } from "@/src/shared/sim/places"
import { digitsOf, drawn, freshPuzzle, type Puzzle } from "./clues"
import { drawnTo } from "./hunters"
import { HUNT } from "./numbers"
import { walkerOf } from "./seats"
import type { SpotterState, TwistedYard } from "./state"

/*
 * The door of the diner locks behind who goes out. What its code is made of stands in two places
 * of the town, where only who walks can see it, and what makes a code of that is at the pilot's desk: see
 * clues.ts. So neither knows it alone.
 */

export type Lock = Readonly<{
  /** Where the two clues of the puzzle are: each in this block. */
  boards: readonly Readonly<{ block: number; isRead: boolean }>[]
  puzzle: Puzzle
  isOpen: boolean
  /** When a wrong code was given last. */
  wrong?: number
}>

export const freshLock = (seed: number, now: number, day: number): Lock => ({
  // The first block is home.
  boards: drawn(
    seed,
    "board",
    now,
    BLOCKS.length - 1,
  )(2).map((each) => ({ block: each + 1, isRead: false })),
  puzzle: freshPuzzle(seed, now, day),
  isOpen: false,
})

export const codeOf = ({ puzzle }: Lock): string => digitsOf(puzzle).join("")

/** Where a clue stands if something would hide it where one comes in, in tiles of the plan. */
const ASIDE: Partial<Record<Block["id"], Readonly<{ x: number; y: number }>>> =
  {
    ambulance: { x: 19.4, y: 14.8 },
    truck: { x: 77.8, y: 12.1 },
  }
export const boardAt = (
  { yard, hunt }: Pick<SpotterState, "yard" | "hunt">,
  i: number,
): Point => {
  const { block } = hunt.lock!.boards[i]
  const { id, enter } = BLOCKS[block]
  return toWorld(yard.map, block, ASIDE[id] ?? enter)
}

const CODE = /^code:([1-9]{4})$/
export const isCode = (choice: string): boolean => CODE.test(choice)
/** What the pilot says to give this code. */
export const codeChoice = (code: string): string => `code:${code}`

/** Whether nobody gets in now. */
export const isLocked = ({ hunt }: Pick<SpotterState, "hunt">): boolean =>
  hunt.lock !== null && !hunt.lock.isOpen
/** So near to the locked door one has come to it, in the units of the map. */
const NEAR = 3 * TILE
/** Whether who walks stands before the door, and doesn't get in. */
export const isAtLocked = (state: SpotterState): boolean => {
  const walker = state.yard.fighters[walkerOf(state)]
  const door = middleOf(mapOf(state.yard.map).home.door)
  return isLocked(state) && farBetween(walker, door) < NEAR
}
const isResting = ({ wrong }: Lock, now: number): boolean =>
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
