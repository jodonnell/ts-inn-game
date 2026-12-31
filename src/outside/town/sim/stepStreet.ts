import { packOf, type Pack } from "./packing"
import {
  fightingOf,
  type FightingInputs,
} from "@/src/outside/combat/sim/yard/input"
import { NO_ROUNDS } from "@/src/outside/combat/sim/raid/kit"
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
import type { Blue, Fighter, Yard } from "@/src/outside/combat/sim/yard/state"
import { canHelp } from "@/src/outside/combat/sim/yard/waves"
import { arenasOf } from "./arenas"
import { armed, isArm, withoutUsed } from "./arming"
import { carriedBy } from "./carrying"
import { drawLies } from "./drawn"
import { takingDrops, withFallen } from "./drops"
import { GEAR } from "./gives"
import { NIGHT } from "./numbers"
import { firstHunters, stepHunters } from "./hunters"
import type { Point } from "@/src/shared/sim/places"
import type { TownMap } from "./place"
import { pumpBeside, pumpNoise, stepPump } from "./pumping"
import { carBeside, fueledCars, siphonNoise, stepSiphon } from "./siphoning"
import { isAtRest, stepLooking, stepSearching } from "./searching"
import { stepClock } from "./clock"
import type { Kept, Night } from "./state"

/* A night in the street: a fight in which one sees only what is before one, see raid/, and all that one is out there for. */

export type Street = Readonly<{ yard: Yard; night: Night }>

/** Somebody who goes out. */
type Goes = Readonly<{
  id: string
  /** Their blue hearts, if they have any. */
  blue?: Blue
  /** What they have to fight with. */
  kept?: Kept
  /** What they have in their backpack, if it is more than that. */
  pack?: Pack
}>

/** Who goes out now. */
type Going = Readonly<{
  step: number
  players: readonly Goes[]
  places: number
}>

type Begins = Going & Readonly<{ seed: number }>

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

/** Who goes out, each before the door and with a place of their own there. */
const startWith = (map: TownMap, players: readonly Goes[]) => {
  const fighters: Record<string, Fighter> = {}
  for (const { id, kept, blue } of players)
    fighters[id] = {
      ...freshFighter(startFor(map, fighters)),
      ...{ hearts: GEAR.hearts, gear: GEAR },
      rounds: Math.min(GEAR.rounds, cartridgesOf(kept)),
      ...(blue && { blue }),
    }
  return fighters
}

/** The street as they come out of the inn. */
export const beginStreet = (
  map: TownMap,
  { seed, step, players, places }: Begins,
): Street => {
  const fighters = startWith(map, players)
  const each = <T>(of: (player: Goes) => T): Readonly<Record<string, T>> =>
    Object.fromEntries(players.map((player) => [player.id, of(player)]))
  /** All rounds that aren't in the pistol already. */
  const pockets = each(({ id, kept }) => {
    const cartridges = cartridgesOf(kept) - fighters[id].rounds
    return { ...NO_ROUNDS, ...kept?.rounds, cartridges }
  })
  const { yard, night } = armed(
    {
      yard: {
        ...{ arena: "street", seed: seed >>> 0 },
        ...(map.id && { map: map.id }),
        phase: { kind: "fight", since: step },
        ...{ wave: 0, come: 0, many: players.length, burst: 0 },
        ...{ fighters, foes: {}, shots: {}, spits: {}, puddles: {} },
      },
      night: {
        ...{ seed: seed >>> 0, began: step, places },
        ...{ lies: drawLies(map, seed), uncovered: {}, leaves: {} },
        // One that was a weapon once may be none any more.
        packs: each(
          ({ kept, pack }) =>
            pack ?? packOf((kept?.arms ?? []).filter(isArm), places),
        ),
        outdoors: each(() => NIGHT.clock.most),
        ...{ searches: {}, spent: {} },
        ...(map.cars && { cars: fueledCars(map, seed) }),
      },
    },
    pockets,
  )
  // In a town with no dens nobody is about at all.
  if (map.dens.length === 0) return { yard, night }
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
    (id) => isHolding(yard.fighters, id) && !canHelp(yard, id, YARD),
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
    isSurge ? withSurge(RAID_YARD) : RAID_YARD,
  )
  // Who helps somebody up does nothing else.
  const helps = all.filter((id) => canHelp(fought, id, YARD))
  const holds = all.filter(
    (id) => !helps.includes(id) && isHolding(fought.fighters, id),
  )
  const packs = withoutUsed(night.packs, yard.fighters, fought.fighters)
  const dropped = withFallen({ ...night, packs }, yard, fought)
  const picked = takingDrops(
    dropped,
    fought.fighters,
    all.filter(
      (id) =>
        given[id].interactPressed &&
        !helps.includes(id) &&
        !dropped.searches[id],
    ),
  )
  const isElsewhere = (id: string) =>
    helps.includes(id) || picked.packs[id] !== dropped.packs[id]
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
    holds.filter((id) => !helps.includes(id)),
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
  return armed(stepClock(map, next, now))
}
