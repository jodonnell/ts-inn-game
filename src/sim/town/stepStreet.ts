import { inputOf, type Inputs } from "../input"
import { freshFighter } from "../yard/create"
import { isUp, stepFighter } from "../yard/fighters"
import { stepHurting } from "../yard/hurting"
import { YARD } from "../yard/numbers"
import { stepShots } from "../yard/shots"
import type { Fighter, Shot, Yard } from "../yard/state"
import { canHelp, stepHelp } from "../yard/waves"
import { arenasOf } from "./arenas"
import { bagBeside, foesAbout, laidOut, takingUp } from "./bags"
import { canFree, stepBaker } from "./baker"
import { drawFoes, drawLies, drawnByKnocks } from "./drawn"
import { gearFor, type KitId, type MealId, type WareId } from "./gives"
import type { LootId, TownMap } from "./place"
import { isAtRest, stepLooking, stepSearching } from "./searching"
import type { Bag, Night } from "./state"
import { stepWandering } from "./wandering"

/* A night in the street: a fight as in the yard, and all that one is out there for. */

export type Street = Readonly<{ yard: Yard; night: Night }>

type Begins = Readonly<{
  seed: number
  step: number
  /** Who goes out, what they have eaten, and what they take along. */
  players: readonly Readonly<{
    id: string
    meals: readonly MealId[]
    kits?: readonly KitId[]
  }>[]
  owns: readonly WareId[]
  places: number
  isBakerHome: boolean
  /** What of what is always there somebody has brought home before. */
  had?: readonly LootId[]
  /** What was left out there the last time. */
  bags?: readonly Bag[]
}>

/** The street as they come out of the inn. */
export const beginStreet = (
  map: TownMap,
  { seed, step, players, owns, places, isBakerHome, had, bags = [] }: Begins,
): Street => {
  const { starts } = map.home
  const drawn = drawFoes(map, seed, players.length, step)
  const lie = laidOut(map, bags)
  const about = foesAbout(map, lie, seed, step)
  const lured = isBakerHome
    ? { foes: {}, minds: {} }
    : drawnByKnocks(map, map.people.baker, seed, players.length, step)
  const foes = { ...drawn.foes, ...lured.foes, ...about.foes }
  const minds = { ...drawn.minds, ...lured.minds, ...about.minds }
  const fighters = players.map(({ id, meals, kits }, i): [string, Fighter] => {
    const gear = gearFor(meals, owns, kits)
    const { hearts, rounds } = gear
    const fresh = freshFighter(starts[i % starts.length])
    return [id, { ...fresh, hearts, rounds, gear }]
  })
  return {
    yard: {
      ...{ arena: "street", seed: seed >>> 0 },
      phase: { kind: "fight", since: step },
      ...{ wave: 0, come: 0, many: players.length, burst: 0 },
      fighters: Object.fromEntries(fighters),
      ...{ foes, shots: {}, spits: {}, puddles: {} },
    },
    night: {
      ...{ seed: seed >>> 0, began: step, minds, places },
      ...{
        lies: drawLies(map, seed, had),
        uncovered: {},
        bags: lie,
        leaves: 0,
      },
      packs: Object.fromEntries(players.map(({ id }) => [id, []])),
      searches: {},
      ...(!isBakerHome && {
        baker: {
          ...{ ...map.people.baker, way: 0 },
          ...{ does: "waits", since: step, helped: 0 },
        },
      }),
    },
  }
}

/** The same fighter, with whether anybody plays them now. */
const withAway = (fighter: Fighter, isAway: boolean): Fighter => {
  if (isAway === (fighter.away === true)) return fighter
  const { away: _, ...rest } = fighter
  void _
  return isAway ? { ...rest, away: true } : rest
}

/** One step in the street, from the state of the game at `step` on. */
export const stepStreet = (
  map: TownMap,
  { yard, night: before }: Street,
  step: number,
  inputs: Inputs,
): Street => {
  if (yard.phase.kind === "lost") return { yard, night: before }
  const now = step + 1
  const { ways, flights } = arenasOf(map)
  const all = Object.keys(yard.fighters)
  const { night, inputs: given } = stepLooking(
    before,
    Object.fromEntries(all.map((id) => [id, inputOf(inputs, id)])),
    now,
  )
  const fighters: Record<string, Fighter> = {}
  const shots: Record<string, Shot> = { ...yard.shots }
  const fired: string[] = []
  for (const id of all) {
    const was = withAway(yard.fighters[id], given[id].away !== undefined)
    if (was.down) {
      fighters[id] = was
      continue
    }
    const { fighter, shot } = stepFighter(
      ...([ways, yard.seed, id, was, given[id], now, YARD] as const),
    )
    fighters[id] = fighter
    if (!shot) continue
    shots[`${id}-${fighter.fired}`] = shot
    fired.push(id)
  }
  const flown = stepShots(flights, { ...yard, shots }, now, YARD)
  const shot: Yard = { ...yard, fighters, ...flown }
  const around = { ways, flights, now, numbers: YARD }
  const { minds, ...moved } = stepWandering(
    { yard: shot, night },
    fired,
    around,
  )
  const hurt = stepHurting(flights, { ...shot, ...moved }, now, YARD)
  const helped = {
    ...hurt,
    fighters: stepHelp(hurt.fighters, inputs, now, YARD),
  }
  // Who helps somebody up does nothing else.
  const helps = all.filter((id) => canHelp(hurt, id, YARD))
  const holds = all.filter(
    (id) =>
      !helps.includes(id) &&
      isUp(helped.fighters[id]) &&
      isAtRest(helped.fighters[id], given[id]),
  )
  const frees = holds.filter((id) => canFree(night.baker, helped.fighters[id]))
  const baker =
    night.baker &&
    stepBaker(
      ...([night.baker, map.people.baker, ways, helped] as const),
      ...([minds, frees, now, YARD] as const),
    )
  const isBusy = (id: string) =>
    helps.includes(id) || canFree(night.baker, helped.fighters[id])
  let lies: Night = { ...night, minds, ...(baker && { baker }) }
  const fetches: string[] = []
  for (const id of all) {
    if (!given[id].interactPressed || isBusy(id)) continue
    const bag = bagBeside(lies, helped.fighters[id])
    if (bag === null) continue
    lies = takingUp(lies, id, bag)
    fetches.push(id)
  }
  const searched = stepSearching(
    map,
    lies,
    helped.fighters,
    (id) => given[id],
    all.filter((id) => isBusy(id) || fetches.includes(id)),
    now,
  )
  const there = Object.values(helped.fighters)
  const areAllDown = there.some(({ down }) => down) && !there.some(isUp)
  return {
    yard: areAllDown
      ? { ...helped, phase: { kind: "lost", since: now } }
      : helped,
    night: searched,
  }
}
