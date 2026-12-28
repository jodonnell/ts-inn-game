import { packOf, type Pack } from "./packing"
import {
  fightingOf,
  type FightingInputs,
} from "@/src/outside/combat/sim/yard/input"
import { NO_ROUNDS, type Rounds } from "@/src/outside/combat/sim/raid/kit"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import {
  RAID_YARD,
  stepRaid,
  withSurge,
} from "@/src/outside/combat/sim/raid/step"
import { freshFighter } from "@/src/outside/combat/sim/yard/create"
import { isUp } from "@/src/outside/combat/sim/yard/fighters"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import type { Blue, Yard } from "@/src/outside/combat/sim/yard/state"
import { canHelp } from "@/src/outside/combat/sim/yard/waves"
import { arenasOf } from "./arenas"
import { armed, isArm, withoutUsed } from "./arming"
import { bagBeside, foesAbout, laidOut, takingUp } from "./bags"
import { canFree, stepFreed } from "./freeing"
import { carriedBy } from "./carrying"
import { drawLies } from "./drawn"
import { takingDrops, withFallen } from "./drops"
import { FIRST_YARD, firstCar, keptNear, stepFirst } from "./firstTrip"
import { gearFor, outdoorsFor, type MealId, type WareId } from "./gives"
import { firstHunters, stepHunters } from "./hunters"
import type { Point } from "@/src/shared/sim/places"
import type { LootId, RescuedId, TownMap } from "./place"
import { pumpBeside, pumpNoise, stepPump } from "./pumping"
import { carBeside, fueledCars, siphonNoise, stepSiphon } from "./siphoning"
import { isAtRest, stepLooking, stepSearching } from "./searching"
import { stepClock } from "./clock"
import type { Bag, Kept, Night } from "./state"
import { captiveAtFirst, foundAgain, type Left } from "./trips"

/* A night in the street: a fight in which one sees only what is before one, see raid/, and all that one is out there for. */

export type Street = Readonly<{ yard: Yard; night: Night }>

/** Somebody who goes out, and what they have eaten. */
type Goes = Readonly<{
  id: string
  meals: readonly MealId[]
  /** Their hearts, if they haven't as many as anybody. */
  hearts?: number
  /** Their blue hearts, if they have any. */
  blue?: Blue
  /** What they have to fight with. */
  kept?: Kept
  /** What they have in their backpack, if it is more than that. */
  pack?: Pack
}>

/** Who goes out now, and what for all of them the inn has bought. */
type Going = Readonly<{
  step: number
  players: readonly Goes[]
  owns: readonly WareId[]
  places: number
}>

type Begins = Going &
  Readonly<{
    seed: number
    /** Who is shut in out there, if anybody is left who can be brought home. */
    captive?: RescuedId
    /** What of what is always there somebody has brought home before. */
    had?: readonly LootId[]
    /** It is the first trip of all: see firstTrip.ts. */
    isFirst?: boolean
    /** What was left out there the last time. */
    bags?: readonly Bag[]
    /** What the trips before of that day have left as it was. */
    left?: Left
  }>

/** How many rounds for the pistol somebody goes out with: what they have kept, and never too few. */
const cartridgesOf = (kept?: Kept): number =>
  // Rounds that were kept once may know of none for the pistol.
  Math.max(RAID.pistol.starts, kept?.rounds.cartridges ?? 0)

/** A place before the inn's door where nobody stands, if there is one. */
const startFor = (
  { home: { starts } }: TownMap,
  fighters: Yard["fighters"],
): Point => {
  const isFree = (at: Point) =>
    Object.values(fighters).every(
      (each) => farBetween(each, at) >= 2 * YARD.fighter.radius,
    )
  return starts.find(isFree) ?? starts[0]
}

/**
 * The street with these in it too, before the inn's door: each has time outdoors of their own,
 * and all else is one for everybody who is there.
 */
export const withMore = (
  map: TownMap,
  { yard, night }: Street,
  { step, players, owns, places }: Going,
): Street => {
  const fighters = { ...yard.fighters }
  for (const { id, meals, kept, ...is } of players) {
    const gear = gearFor(meals, owns)
    const { hearts = gear.hearts, blue } = is
    const rounds = Math.min(gear.rounds, cartridgesOf(kept))
    const fresh = freshFighter(startFor(map, fighters))
    fighters[id] = {
      ...{ ...fresh, hearts, rounds, gear },
      ...(blue && { blue }),
    }
  }
  // One that was a weapon once may be none any more.
  const packs = players.map(({ id, kept, pack }) => [
    id,
    pack ?? packOf((kept?.arms ?? []).filter(isArm), places),
  ])
  const outdoors = players.map(({ id }) => [id, outdoorsFor(owns)])
  /** All rounds that aren't in the pistol already. */
  const pockets = players.map(({ id, kept }) => {
    const cartridges = cartridgesOf(kept) - fighters[id].rounds
    return [id, { ...NO_ROUNDS, ...kept?.rounds, cartridges }]
  })
  return armed(
    {
      yard: {
        ...{ ...yard, fighters, many: Object.keys(fighters).length },
        // They come just in time for who lies there.
        ...(yard.phase.kind === "lost" && {
          phase: { kind: "fight", since: step },
        }),
      },
      night: {
        ...{ ...night, places: Math.max(night.places, places) },
        packs: { ...night.packs, ...(Object.fromEntries(packs) as Packs) },
        outdoors: {
          ...night.outdoors,
          ...(Object.fromEntries(outdoors) as Night["outdoors"]),
        },
      },
    },
    Object.fromEntries(pockets) as Record<string, Rounds>,
  )
}
type Packs = Night["packs"]

/** The street without these, who are at the inn again. */
export const withoutThem = (
  { yard, night }: Street,
  ids: readonly string[],
): Street => {
  const left = <T>(all: Readonly<Record<string, T>>) =>
    Object.fromEntries(Object.entries(all).filter(([id]) => !ids.includes(id)))
  const fighters = left(yard.fighters)
  return {
    yard: {
      ...{ ...yard, fighters },
      many: Math.max(1, Object.keys(fighters).length),
    },
    night: {
      ...{ ...night, packs: left(night.packs), leaves: left(night.leaves) },
      ...{ outdoors: left(night.outdoors), spent: left(night.spent) },
      searches: left(night.searches),
    },
  }
}

/** The street as they come out of the inn. */
export const beginStreet = (
  map: TownMap,
  { seed, captive, had, bags = [], left, isFirst, ...going }: Begins,
): Street => {
  const { step, places } = going
  const lie = laidOut(map, bags)
  const about = foesAbout(map, lie, seed, step)
  const street: Street = {
    yard: {
      ...{ arena: "street", seed: seed >>> 0 },
      ...(map.id && { map: map.id }),
      phase: { kind: "fight", since: step },
      ...{ wave: 0, come: 0, many: 1, burst: 0 },
      ...{ fighters: {}, foes: about.foes },
      ...{ shots: {}, spits: {}, puddles: {} },
    },
    night: {
      ...{ seed: seed >>> 0, began: step, hats: about.hats, places },
      ...(left
        ? foundAgain(left, had)
        : { lies: drawLies(map, seed, had), uncovered: {} }),
      ...{ bags: lie, leaves: {}, packs: {}, outdoors: {} },
      ...{ searches: {}, spent: {} },
      ...(map.cars && {
        cars: isFirst ? firstCar(map) : (left?.cars ?? fueledCars(map, seed)),
      }),
      ...(isFirst && { first: {} }),
      ...(captive &&
        !isFirst && { captive: captiveAtFirst(captive, map, left, step) }),
    },
  }
  const { yard, night } = withMore(map, street, going)
  // In a town with no dens nobody is about at all, and on the first trip only one, later on.
  if (map.dens.length === 0 || isFirst) return { yard, night }
  const { foes, hunters } = firstHunters(map, yard, step)
  return { yard: { ...yard, foes }, night: { ...night, hunters } }
}

/** One step in the street, from the state of the game at `step` on. */
export const stepStreet = (
  map: TownMap,
  { yard, night: before }: Street,
  step: number,
  inputs: FightingInputs,
  /** Whether there is a surge, in which all of them are on edge. */
  isSurge = false,
): Street => {
  if (yard.phase.kind === "lost") return { yard, night: before }
  const now = step + 1
  const { ways } = arenasOf(map)
  const all = Object.keys(yard.fighters)
  const { night, inputs: given } = stepLooking(
    before,
    Object.fromEntries(all.map((id) => [id, fightingOf(inputs, id)])),
    now,
  )
  const isHolding = (fighters: Yard["fighters"], id: string) =>
    isUp(fighters[id]) && isAtRest(fighters[id], given[id])
  const siphons = all.filter(
    (id) =>
      isHolding(yard.fighters, id) &&
      !canHelp(yard, id, YARD) &&
      !canFree(night.captive, yard.fighters[id]),
  )
  const numbers = night.first ? FIRST_YARD : RAID_YARD
  const raided = stepRaid(
    ways,
    yard,
    step,
    given,
    [
      ...pumpNoise(map, night),
      ...siphonNoise(map, night, yard.fighters, siphons),
    ],
    carriedBy(night),
    isSurge ? withSurge(numbers) : numbers,
  )
  const fought = night.first ? keptNear(map, raided) : raided
  // Who helps somebody up does nothing else.
  const helps = all.filter((id) => canHelp(fought, id, YARD))
  const holds = all.filter(
    (id) => !helps.includes(id) && isHolding(fought.fighters, id),
  )
  const frees = holds.filter((id) =>
    canFree(night.captive, fought.fighters[id]),
  )
  const captive =
    night.captive &&
    stepFreed(
      night.captive,
      ...([map.people[night.captive.who], ways, fought] as const),
      ...([frees, now, YARD] as const),
    )
  const isBusy = (id: string) =>
    helps.includes(id) || canFree(night.captive, fought.fighters[id])
  const packs = withoutUsed(night.packs, yard.fighters, fought.fighters)
  let lies: Night = { ...night, packs, ...(captive && { captive }) }
  const fetches: Record<string, Rounds> = {}
  for (const id of all) {
    if (!given[id].interactPressed || isBusy(id)) continue
    const bag = bagBeside(lies, fought.fighters[id])
    if (bag === null) continue
    const { night: next, rounds } = takingUp(lies, id, bag)
    lies = next
    fetches[id] = rounds
  }
  const dropped = withFallen(lies, yard, fought)
  const picked = takingDrops(
    dropped,
    fought.fighters,
    all.filter(
      (id) =>
        given[id].interactPressed &&
        !isBusy(id) &&
        !fetches[id] &&
        !dropped.searches[id],
    ),
  )
  const isElsewhere = (id: string) =>
    isBusy(id) ||
    fetches[id] !== undefined ||
    picked.packs[id] !== dropped.packs[id]
  const pumped = stepPump(map, picked, fought.fighters, {
    presses: all.filter((id) => given[id].interactPressed && !isElsewhere(id)),
    holds,
  })
  const isAtFuel = (id: string) =>
    pumpBeside(map, pumped, fought.fighters[id]) !== null ||
    carBeside(map, pumped, fought.fighters[id]) !== null
  const siphoned = stepSiphon(
    map,
    pumped,
    fought.fighters,
    holds.filter((id) => !isBusy(id)),
  )
  const searched = stepSearching(
    map,
    siphoned,
    fought.fighters,
    (id) => given[id],
    all.filter((id) => isElsewhere(id) || isAtFuel(id)),
    now,
  )
  const { yard: after, hunters } = stepHunters(map, fought, searched, now)
  const hunted = { ...searched, ...(hunters && { hunters }) }
  const next = { yard: after, night: hunted }
  return armed(
    night.first
      ? stepFirst(map, next, yard.phase, now)
      : stepClock(map, next, now),
    fetches,
  )
}
