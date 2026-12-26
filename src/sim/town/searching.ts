import type { PlayerInput } from "../input"
import type { Point } from "../world"
import { isUp } from "../yard/fighters"
import type { Fighter } from "../yard/state"
import { FOUND } from "./gives"
import { NIGHT } from "./numbers"
import type { LootId, Spot, TownMap } from "./place"
import type { Night } from "./state"

/* What lies in cupboards, on shelves and in crates, and how it gets into a backpack. */

/** How far somebody is from what is there. */
const farTo = ({ x, y }: Point, { width, height, ...from }: Spot) =>
  Math.hypot(
    Math.max(from.x - x, 0, x - from.x - width),
    Math.max(from.y - y, 0, y - from.y - height),
  )

/** What somebody can search from where they are: the nearest that nobody has been through. */
export const spotBeside = (
  { spots }: TownMap,
  { searched, lies }: Pick<Night, "searched" | "lies">,
  fighter: Fighter | undefined,
): Spot | null => {
  if (!fighter || !isUp(fighter)) return null
  let best: Spot | null = null
  let least: number = NIGHT.reach
  for (const spot of spots) {
    // What was too much is still there to be fetched.
    if (searched.includes(spot.id) && !lies[spot.id]) continue
    const far = farTo(fighter, spot)
    if (far < least) [best, least] = [spot, far]
  }
  return best
}

const sorted = (all: readonly LootId[]) =>
  all.toSorted((one, other) => FOUND[other].worth - FOUND[one].worth)

/** Whether they only hold E, and nothing else. */
export const isAtRest = (fighter: Fighter, input: PlayerInput) =>
  input.interactHeld &&
  !fighter.goes &&
  fighter.rolls === undefined &&
  input.fight?.shoots !== true

/** What is where once somebody has been through it. */
const emptied = (
  night: Night,
  id: string,
  spot: string,
  now: number,
): Night => {
  const { [spot]: what = [], ...lies } = night.lies
  const all = sorted([...night.packs[id], ...what])
  const [pack, left] = [all.slice(0, night.places), all.slice(night.places)]
  return {
    ...night,
    lies: left.length > 0 ? { ...lies, [spot]: left } : lies,
    searched: night.searched.includes(spot)
      ? night.searched
      : [...night.searched, spot],
    packs: { ...night.packs, [id]: pack },
    found: {
      ...night.found,
      [id]: { what: sorted(what), isFull: left.length > 0, at: now },
    },
  }
}

/** The night once each of these has gone on with what they search. `busy` are at something else. */
export const stepSearching = (
  map: TownMap,
  before: Night,
  fighters: Readonly<Record<string, Fighter>>,
  inputOf: (id: string) => PlayerInput,
  busy: readonly string[],
  now: number,
): Night => {
  let night = before
  const searches: Record<string, Night["searches"][string]> = {}
  for (const [id, fighter] of Object.entries(fighters)) {
    if (busy.includes(id) || !isAtRest(fighter, inputOf(id))) continue
    const spot = spotBeside(map, night, fighter)
    // Who has just found that it is too much would only begin again and again.
    const last = night.found[id]
    if (!spot || (last?.isFull && now - last.at < NIGHT.searches)) continue
    const old = before.searches[id]
    const took = old?.spot === spot.id ? old.took + 1 : 1
    if (took < NIGHT.searches) searches[id] = { spot: spot.id, took }
    else night = emptied(night, id, spot.id, now)
  }
  const had = Object.keys(before.searches).length > 0
  return had || Object.keys(searches).length > 0
    ? { ...night, searches }
    : night
}
