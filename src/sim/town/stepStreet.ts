import { inputOf, type Inputs } from "../input"
import { stepRaid } from "../raid/step"
import { freshFighter } from "../yard/create"
import { isUp } from "../yard/fighters"
import { YARD } from "../yard/numbers"
import type { Fighter, Yard } from "../yard/state"
import { canHelp } from "../yard/waves"
import { arenasOf } from "./arenas"
import { bagBeside, foesAbout, laidOut, takingUp } from "./bags"
import { canFree, stepBaker } from "./baker"
import { drawFoes, drawLies } from "./drawn"
import { gearFor, type KitId, type MealId, type WareId } from "./gives"
import type { LootId, TownMap } from "./place"
import { isAtRest, stepLooking, stepSearching } from "./searching"
import type { Bag, Night } from "./state"

/* A night in the street: a fight in which one sees only what is before one, see raid/, and all that one is out there for. */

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
  const foes = { ...drawn, ...about.foes }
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
      ...{ seed: seed >>> 0, began: step, hats: about.hats, places },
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

/** One step in the street, from the state of the game at `step` on. */
export const stepStreet = (
  map: TownMap,
  { yard, night: before }: Street,
  step: number,
  inputs: Inputs,
): Street => {
  if (yard.phase.kind === "lost") return { yard, night: before }
  const now = step + 1
  const { ways } = arenasOf(map)
  const all = Object.keys(yard.fighters)
  const { night, inputs: given } = stepLooking(
    before,
    Object.fromEntries(all.map((id) => [id, inputOf(inputs, id)])),
    now,
  )
  const fought = stepRaid(ways, yard, step, given)
  // Who helps somebody up does nothing else.
  const helps = all.filter((id) => canHelp(fought, id, YARD))
  const holds = all.filter(
    (id) =>
      !helps.includes(id) &&
      isUp(fought.fighters[id]) &&
      isAtRest(fought.fighters[id], given[id]),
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
  let lies: Night = { ...night, ...(baker && { baker }) }
  const fetches: string[] = []
  for (const id of all) {
    if (!given[id].interactPressed || isBusy(id)) continue
    const bag = bagBeside(lies, fought.fighters[id])
    if (bag === null) continue
    lies = takingUp(lies, id, bag)
    fetches.push(id)
  }
  const searched = stepSearching(
    map,
    lies,
    fought.fighters,
    (id) => given[id],
    all.filter((id) => isBusy(id) || fetches.includes(id)),
    now,
  )
  return { yard: fought, night: searched }
}
