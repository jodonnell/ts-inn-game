import type { FightingInput } from "@/src/outside/combat/sim/yard/input"
import type { Point, Rect } from "@/src/shared/sim/places"
import { isUp } from "@/src/outside/combat/sim/yard/fighters"
import { isClear } from "@/src/outside/combat/sim/yard/paths"
import type { Fighter } from "@/src/outside/combat/sim/yard/state"
import { arenasOf } from "./arenas"
import { isArm } from "./arming"
import { byWorth, FOUND, takenUp } from "./gives"
import { NIGHT } from "./numbers"
import type { LootId, Spot, TownMap } from "./place"
import type { Night } from "./state"

/*
 * What lies in cupboards, on shelves and in crates, and how it gets into a backpack. Who opens
 * one sees how many things are in it, and uncovers them one after another, for as long as they
 * stay. They take what they want of that, and leave what they would rather not carry. Nothing
 * stands still meanwhile.
 */

/** So far before a thing one looks for what is in between, in units. */
const SHORT = 20

/** How far somebody is from what is there. */
export const farTo = ({ x, y }: Point, { width, height, ...from }: Rect) =>
  Math.hypot(
    Math.max(from.x - x, 0, x - from.x - width),
    Math.max(from.y - y, 0, y - from.y - height),
  )

/** Whether no wall is between: rooms with thin ones would else be emptied from outside. */
const isOpenTo = (map: TownMap, at: Point, spot: Spot): boolean => {
  const { width, height } = spot
  const nearest = {
    x: Math.min(Math.max(at.x, spot.x), spot.x + width),
    y: Math.min(Math.max(at.y, spot.y), spot.y + height),
  }
  // It mostly is among the things itself, so this stops just before it.
  const short = {
    x: nearest.x + Math.sign(at.x - nearest.x) * SHORT,
    y: nearest.y + Math.sign(at.y - nearest.y) * SHORT,
  }
  return isClear(arenasOf(map).flights, at, short, 0)
}

/** Whether nothing is left in it, as somebody has seen. */
export const isEmptied = (
  { lies, uncovered }: Pick<Night, "lies" | "uncovered">,
  spot: string,
): boolean => {
  const all = lies[spot] ?? []
  const { shown } = uncovered[spot] ?? { shown: 0 }
  // One that never had anything in it still has to be opened for that to be known.
  return (
    uncovered[spot] !== undefined && shown >= all.length && !all.some(Boolean)
  )
}

/** What somebody can look into from where they are: the nearest that may have anything in it. */
export const spotBeside = (
  map: TownMap,
  night: Pick<Night, "lies" | "uncovered">,
  fighter: Fighter | undefined,
): Spot | null => {
  if (!fighter || !isUp(fighter)) return null
  let best: Spot | null = null
  let least: number = NIGHT.reach
  for (const spot of map.spots) {
    const far = farTo(fighter, spot)
    if (far >= least || isEmptied(night, spot.id)) continue
    if (!isOpenTo(map, fighter, spot)) continue
    ;[best, least] = [spot, far]
  }
  return best
}

const isWalking = ({ moveX, moveY, fight }: FightingInput) =>
  moveX !== 0 || moveY !== 0 || fight?.way !== undefined

/** Whether they only stand there, or hold E. */
export const isAtRest = (fighter: Fighter, input: FightingInput) =>
  input.interactHeld &&
  !fighter.goes &&
  fighter.rolls === undefined &&
  input.fight?.shoots !== true

const without = <T>(
  all: Readonly<Record<string, T>>,
  id: string,
): Readonly<Record<string, T>> =>
  Object.fromEntries(Object.entries(all).filter(([each]) => each !== id))

const closed = (night: Night, id: string): Night =>
  night.searches[id]
    ? { ...night, searches: without(night.searches, id) }
    : night

/** What somebody does while they still look into something: they don't walk. */
const standing = (input: FightingInput): FightingInput => {
  const { fight, ...rest } = input
  const { way: _, ...aims } = fight ?? { aim: 0 }
  void _
  return { ...rest, moveX: 0, moveY: 0, ...(fight && { fight: aims }) }
}

/**
 * Whether each who looks into something goes on with that, before anybody has moved: who
 * walks, rolls or shoots doesn't. What they are left to do besides is in the inputs.
 */
export const stepLooking = (
  before: Night,
  inputs: Readonly<Record<string, FightingInput>>,
  now: number,
): Readonly<{
  night: Night
  inputs: Readonly<Record<string, FightingInput>>
}> => {
  let night = before
  const left = { ...inputs }
  for (const [id, search] of Object.entries(before.searches)) {
    const input = inputs[id]
    const walks = isWalking(input)
    const isSettling =
      search.stands === undefined && now - search.since <= NIGHT.settles
    const goes =
      input.away !== undefined ||
      input.choice === "leave" ||
      input.fight?.rolls === true ||
      input.fight?.shoots === true ||
      (walks && !isSettling)
    if (goes) {
      night = closed(night, id)
      continue
    }
    left[id] = standing(input)
    if (!walks && !search.stands)
      night = {
        ...night,
        searches: { ...night.searches, [id]: { ...search, stands: true } },
      }
  }
  return { night, inputs: left }
}

const DEED = /^(take|drop) (\d{1,2})$/
/** Whether a choice is one that is made while searching, wherever it comes from. */
export const isSearchChoice = (choice: string): boolean =>
  choice === "all" || choice === "leave" || DEED.test(choice)

/** One of the places that is uncovered and has something in it. */
const canTake = (night: Night, spot: string, i: number): LootId | null =>
  i < (night.uncovered[spot]?.shown ?? 0)
    ? (night.lies[spot]?.[i] ?? null)
    : null

export const hasRoomFor = (
  { packs, places }: Pick<Night, "packs" | "places">,
  id: string,
  what: LootId,
): boolean => {
  const pack = packs[id] ?? []
  // Two mops are no more than one.
  if (isArm(what) && pack.includes(what)) return false
  return takenUp(pack) + FOUND[what].size <= places
}

const taking = (night: Night, id: string, spot: string, i: number): Night => {
  const what = canTake(night, spot, i)
  if (what === null || !hasRoomFor(night, id, what)) return night
  const lies = night.lies[spot].map((each, at) => (at === i ? null : each))
  return {
    ...night,
    lies: { ...night.lies, [spot]: lies },
    packs: { ...night.packs, [id]: [...night.packs[id], what] },
  }
}

/** All that is uncovered, the best for the place it takes up first. */
const takingAll = (night: Night, id: string, spot: string): Night =>
  (night.lies[spot] ?? [])
    .flatMap((_, i) => {
      const what = canTake(night, spot, i)
      return what === null ? [] : [{ i, what }]
    })
    .toSorted((one, other) => byWorth(one.what, other.what))
    .reduce((now, { i }) => taking(now, id, spot, i), night)

/** Back to where it can be seen: into the first empty place, or beside all others. */
const dropping = (night: Night, id: string, spot: string, i: number): Night => {
  const what = night.packs[id][i]
  if (what === undefined) return night
  const all = night.lies[spot] ?? []
  const { shown, took } = night.uncovered[spot] ?? { shown: 0, took: 0 }
  const empty = all.slice(0, shown).indexOf(null)
  const lies =
    empty >= 0
      ? all.map((each, at) => (at === empty ? what : each))
      : [...all.slice(0, shown), what, ...all.slice(shown)]
  return {
    ...night,
    lies: { ...night.lies, [spot]: lies },
    uncovered: {
      ...night.uncovered,
      [spot]: { shown: empty >= 0 ? shown : shown + 1, took },
    },
    packs: {
      ...night.packs,
      [id]: night.packs[id].filter((_, at) => at !== i),
    },
  }
}

/** What they say to do with it: "take 0", "drop 0" or "all". Anything else does nothing. */
const doing = (
  night: Night,
  id: string,
  spot: string,
  choice: string | null,
): Night => {
  if (choice === null) return night
  if (choice === "all") return takingAll(night, id, spot)
  const [, what, i] = DEED.exec(choice) ?? []
  if (what === "take") return taking(night, id, spot, Number(i))
  return what === "drop" ? dropping(night, id, spot, Number(i)) : night
}

/** One more step of uncovering what is next in this spot. */
const uncovering = (night: Night, spot: string): Night => {
  const all = night.lies[spot] ?? []
  const { shown, took } = night.uncovered[spot] ?? { shown: 0, took: 0 }
  const next = all[shown]
  if (!next) return night
  const isDone = took + 1 >= NIGHT.uncovers[FOUND[next].rarity]
  return {
    ...night,
    uncovered: {
      ...night.uncovered,
      [spot]: isDone
        ? { shown: shown + 1, took: 0 }
        : { shown, took: took + 1 },
    },
  }
}

/**
 * The night once each has gone on with what they look into, or has opened something. `busy`
 * are at something else.
 */
export const stepSearching = (
  map: TownMap,
  before: Night,
  fighters: Readonly<Record<string, Fighter>>,
  inputOf: (id: string) => FightingInput,
  busy: readonly string[],
  now: number,
): Night => {
  let night = before
  for (const [id, fighter] of Object.entries(fighters)) {
    const search = night.searches[id]
    if (search) {
      const isHit = fighter.hurt !== undefined && fighter.hurt >= search.since
      if (isHit || !isUp(fighter)) night = closed(night, id)
      else
        night = uncovering(
          doing(night, id, search.spot, inputOf(id).choice),
          search.spot,
        )
      continue
    }
    if (!inputOf(id).interactPressed || busy.includes(id)) continue
    if (fighter.rolls !== undefined) continue
    const spot = spotBeside(map, night, fighter)
    if (!spot) continue
    night = {
      ...night,
      searches: { ...night.searches, [id]: { spot: spot.id, since: now } },
      uncovered: night.uncovered[spot.id]
        ? night.uncovered
        : { ...night.uncovered, [spot.id]: { shown: 0, took: 0 } },
    }
  }
  return night
}
