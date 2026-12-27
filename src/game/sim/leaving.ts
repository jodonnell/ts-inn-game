import { whatIn } from "@/src/outside/town/sim/packing"
import { dayOf, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { withEarned } from "@/src/sim/money"
import {
  hasRounds,
  NO_ROUNDS,
  roundsOf,
} from "@/src/outside/combat/sim/raid/kit"
import type { Player } from "@/src/sim/state"
import { isArm } from "@/src/outside/town/sim/arming"
import { leftBehind } from "@/src/outside/town/sim/bags"
import {
  FOUND,
  KIT_IDS,
  LOOT,
  placesIn,
  type KitId,
} from "@/src/outside/town/sim/gives"
import { comesIn } from "@/src/outside/town/sim/leaving"
import type { LootId } from "@/src/outside/town/sim/place"
import { besideBeds } from "./places"
import type { Night } from "@/src/outside/town/sim/state"
import { beginStreet } from "@/src/outside/town/sim/stepStreet"
import { mapOf } from "@/src/outside/town/sim/theMap"
import type { World } from "@/src/sim/world"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import type { NightNews, Town, WholeState } from "./state"

/* From the inn into the street in the evening, and back home. */

/** What each takes along of what was found for that, and what is left of it. */
const packedKits = (
  { stock }: Town,
  many: number,
): Readonly<{ stock: Town["stock"]; kits: readonly (readonly KitId[])[] }> => ({
  kits: Array.from({ length: many }, (_, i) =>
    KIT_IDS.filter((kit) => stock[kit] > i),
  ),
  stock: {
    ...stock,
    ...Object.fromEntries(
      KIT_IDS.map((kit) => [kit, Math.max(0, stock[kit] - many)]),
    ),
  },
})

/** The state with all players out in the street. */
export const goOut = (state: WholeState, town: Town): WholeState => {
  const { step } = state
  const nights = town.nights + 1
  const { stock, kits } = packedKits(town, state.players.length)
  const { yard, night } = beginStreet(mapOf(town.map), {
    ...{ seed: chance(town.seed, "night", nights, 2 ** 32), step },
    players: state.players.map(({ id }, i) => ({
      ...{ id, meals: town.meals[id] ?? [], kits: kits[i] },
      ...(town.kept[id] && { kept: town.kept[id] }),
    })),
    ...{ owns: town.owns, places: placesIn(town.owns) },
    ...{ isBakerHome: town.baker !== undefined, bags: town.bags },
    // Flour is there each night, as the bread needs it, and so is medicine until it is given.
    had: town.had.filter(
      (each) =>
        each !== "flour" &&
        (each !== "medicine" ||
          town.stock.medicine > 0 ||
          town.patient.since !== undefined),
    ),
  })
  const { waits: _, news: __, ...rest } = town
  void [_, __]
  return {
    ...{ ...state, yard },
    town: {
      ...rest,
      stock,
      bags: [],
      nights,
      night,
      talks: {},
      rests: [],
      carries: [],
    },
  }
}

const counted = (all: readonly LootId[], what: LootId) =>
  all.filter((each) => each === what).length

/** The inn's money and its shelves with all of this. */
const withBrought = (
  state: WholeState,
  town: Town,
  brought: readonly LootId[],
  config: Config,
): Readonly<{ state: WholeState; town: Town }> => {
  const pays = brought.reduce(
    (sum, each) => sum + (FOUND[each].sold ? FOUND[each].worth : 0),
    0,
  )
  const day = dayOf(timeOf(state, config), config)
  const stock = Object.fromEntries(
    LOOT.map((each) => [
      each,
      town.stock[each] + (FOUND[each].sold ? 0 : counted(brought, each)),
    ]),
  ) as Town["stock"]
  return {
    state:
      pays > 0 ? { ...state, earned: withEarned(state, pays, day) } : state,
    town: {
      ...{ ...town, stock },
      had: LOOT.filter(
        (each) => town.had.includes(each) || brought.includes(each),
      ),
    },
  }
}

const NOT_IN_BED = [
  "talk",
  "workIn",
  "tired",
  "puffs",
  "reads",
  "page",
] as const

/** In bed, for the night to go by. */
const inBed = (
  world: World,
  players: readonly Player[],
  day: number,
): readonly Player[] => {
  const beds = besideBeds(world)
  return players.map((player, i) => {
    const rest: Player = { ...player }
    for (const each of NOT_IN_BED) delete (rest as Partial<Player>)[each]
    const place = beds[i % Math.max(1, beds.length)] ?? player.place
    return { ...rest, place, inBed: day }
  })
}

/**
 * The state with all players at home and in bed, with what they had with them, if they came
 * through the door by themselves. The day is the one whose evening they went out on.
 */
export const comeHome = (
  world: World,
  out: WholeState,
  before: Town,
  night: Night,
  how: NightNews["kind"],
  config: Config,
): WholeState => {
  const { yard, ...state } = out
  const { night: _, ...rest } = before
  void _
  const isIn = (id: string) => {
    const fighter = yard?.fighters[id]
    return how === "home" && fighter !== undefined && !fighter.down
  }
  const brought = Object.entries(night.packs).flatMap(([id, pack]) =>
    isIn(id) ? whatIn(pack).filter((each) => !isArm(each)) : [],
  )
  // What they had before is no news.
  const had = (id: string) => rest.kept[id]?.arms ?? []
  const news = Object.entries(night.packs).flatMap(([id, pack]) =>
    isIn(id)
      ? whatIn(pack).filter((each) => !isArm(each) || !had(id).includes(each))
      : [],
  )
  const kept = Object.entries(night.packs).flatMap(([id, pack]) => {
    const arms = whatIn(pack).filter(isArm)
    const rounds = yard ? roundsOf(yard.fighters[id]) : NO_ROUNDS
    const isAny = arms.length > 0 || hasRounds(rounds)
    return isIn(id) && isAny ? [[id, { arms, rounds }] as const] : []
  })
  const began = timeOf({ ...state, step: night.began }, config)
  // After midnight it is still that evening's night.
  const day = dayOf(began - 4 * 60, config)
  const isBakerNew = how === "home" && comesIn(mapOf(rest.map), night.baker)
  const { state: paid, town } = withBrought(state, rest, brought, config)
  const beds = besideBeds(world)
  const place = beds[0] ?? state.players[0].place
  return {
    ...{ ...paid, players: inBed(world, paid.players, day) },
    town: {
      ...town,
      kept: Object.fromEntries(kept),
      // Whatever still lay there is gone for good.
      bags: yard ? leftBehind(yard, night.packs, isIn) : [],
      meals: {},
      ...(isBakerNew && { baker: { since: day + 1, place } }),
      news: {
        ...{ kind: how, at: state.step, brought: news },
        ...(isBakerNew && { baker: true as const }),
      },
    },
  }
}
