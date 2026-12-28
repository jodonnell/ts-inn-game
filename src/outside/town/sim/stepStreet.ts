import { packOf, type Pack } from "./packing"
import {
  fightingOf,
  type FightingInputs,
} from "@/src/outside/combat/sim/yard/input"
import { NO_ROUNDS, type Rounds } from "@/src/outside/combat/sim/raid/kit"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { stepRaid } from "@/src/outside/combat/sim/raid/step"
import { freshFighter } from "@/src/outside/combat/sim/yard/create"
import { isUp } from "@/src/outside/combat/sim/yard/fighters"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import type { Fighter, Yard } from "@/src/outside/combat/sim/yard/state"
import { canHelp } from "@/src/outside/combat/sim/yard/waves"
import { arenasOf } from "./arenas"
import { armed, isArm, withoutUsed } from "./arming"
import { bagBeside, foesAbout, laidOut, takingUp } from "./bags"
import { canFree, stepBaker } from "./baker"
import { carriedBy } from "./carrying"
import { drawLies } from "./drawn"
import { takingDrops, withFallen } from "./drops"
import { FIRST_YARD, firstCar, stepFirst } from "./firstTrip"
import { gearFor, outdoorsFor, type MealId, type WareId } from "./gives"
import { firstHunters, stepHunters, type Hunt } from "./hunters"
import type { LootId, TownMap } from "./place"
import { pumpBeside, pumpNoise, stepPump } from "./pumping"
import { carBeside, fueledCars, siphonNoise, stepSiphon } from "./siphoning"
import { isAtRest, stepLooking, stepSearching } from "./searching"
import { stepClock } from "./clock"
import type { Bag, Kept, Night } from "./state"
import { bakerAtFirst, foundAgain, type Left } from "./trips"

/* A night in the street: a fight in which one sees only what is before one, see raid/, and all that one is out there for. */

export type Street = Readonly<{ yard: Yard; night: Night }>

type Begins = Readonly<{
  seed: number
  step: number
  /** Who goes out, and what they have eaten. */
  players: readonly Readonly<{
    id: string
    meals: readonly MealId[]
    /** Their hearts, if they haven't as many as anybody. */
    hearts?: number
    /** What they have to fight with. */
    kept?: Kept
    /** What they have in their backpack, if it is more than that. */
    pack?: Pack
  }>[]
  owns: readonly WareId[]
  places: number
  isBakerHome: boolean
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

/** The street as they come out of the inn. */
export const beginStreet = (
  map: TownMap,
  { seed, step, players, owns, places, isBakerHome, had, ...before }: Begins,
): Street => {
  const { bags = [], left, isFirst } = before
  const { starts } = map.home
  const lie = laidOut(map, bags)
  const about = foesAbout(map, lie, seed, step)
  const fighters = players.map(
    ({ id, meals, kept, ...is }, i): [string, Fighter] => {
      const gear = gearFor(meals, owns)
      const { hearts = gear.hearts } = is
      const rounds = Math.min(gear.rounds, cartridgesOf(kept))
      const fresh = freshFighter(starts[i % starts.length])
      return [id, { ...fresh, hearts, rounds, gear }]
    },
  )
  const there = {
    ...{ seed: seed >>> 0, fighters: Object.fromEntries(fighters) },
    foes: about.foes,
  }
  // In a town with no dens nobody is about at all, and on the first trip only one, later on.
  const { foes, hunters }: Partial<Hunt> & Pick<Hunt, "foes"> =
    map.dens.length > 0 && !isFirst ? firstHunters(map, there, step) : there
  const yard: Yard = {
    ...{ arena: "street", seed: there.seed },
    ...(map.id && { map: map.id }),
    phase: { kind: "fight", since: step },
    ...{ wave: 0, come: 0, many: players.length, burst: 0 },
    fighters: there.fighters,
    ...{ foes, shots: {}, spits: {}, puddles: {} },
  }
  const night: Night = {
    ...{ seed: seed >>> 0, began: step, hats: about.hats, places },
    ...(left
      ? foundAgain(left)
      : { lies: drawLies(map, seed, had), uncovered: {} }),
    ...{ bags: lie, leaves: 0 },
    // One that was a weapon once may be none any more.
    packs: Object.fromEntries(
      players.map(({ id, kept, pack }) => [
        id,
        pack ?? packOf((kept?.arms ?? []).filter(isArm), places),
      ]),
    ),
    outdoors: Object.fromEntries(
      players.map(({ id }) => [id, outdoorsFor(owns)]),
    ),
    ...{ searches: {}, spent: {} },
    ...(map.cars && {
      cars: isFirst ? firstCar(map) : (left?.cars ?? fueledCars(map, seed)),
    }),
    ...(isFirst && { first: {} }),
    ...(hunters && { hunters }),
    ...(!isBakerHome && !isFirst && { baker: bakerAtFirst(map, left, step) }),
  }
  /** All rounds that aren't in the pistol already. */
  const pockets = players.map(({ id, kept }) => {
    const cartridges = cartridgesOf(kept) - yard.fighters[id].rounds
    return [id, { ...NO_ROUNDS, ...kept?.rounds, cartridges }]
  })
  return armed(
    { yard, night },
    Object.fromEntries(pockets) as Record<string, Rounds>,
  )
}

/** One step in the street, from the state of the game at `step` on. */
export const stepStreet = (
  map: TownMap,
  { yard, night: before }: Street,
  step: number,
  inputs: FightingInputs,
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
      !canFree(night.baker, yard.fighters[id]),
  )
  const fought = stepRaid(
    ways,
    yard,
    step,
    given,
    [
      ...pumpNoise(map, night),
      ...siphonNoise(map, night, yard.fighters, siphons),
    ],
    carriedBy(night),
    night.first && FIRST_YARD,
  )
  // Who helps somebody up does nothing else.
  const helps = all.filter((id) => canHelp(fought, id, YARD))
  const holds = all.filter(
    (id) => !helps.includes(id) && isHolding(fought.fighters, id),
  )
  const frees = holds.filter((id) => canFree(night.baker, fought.fighters[id]))
  const baker =
    night.baker &&
    stepBaker(
      ...([night.baker, map.people.baker, ways, fought] as const),
      ...([frees, now, YARD] as const),
    )
  const isBusy = (id: string) =>
    helps.includes(id) || canFree(night.baker, fought.fighters[id])
  const packs = withoutUsed(night.packs, yard.fighters, fought.fighters)
  let lies: Night = { ...night, packs, ...(baker && { baker }) }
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
