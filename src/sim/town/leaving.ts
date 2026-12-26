import { dayOf, timeOf } from "../clock"
import type { Config } from "../config"
import { withEarned } from "../money"
import type { GameState, Player } from "../state"
import { middleOf, type World } from "../world"
import { hasRounds, NO_ROUNDS, roundsOf } from "../raid/kit"
import { chance } from "../yard/chance"
import { farBetween } from "../yard/geometry"
import { isArm } from "./arming"
import { leftBehind } from "./bags"
import { FOUND, KIT_IDS, LOOT, placesIn, type KitId } from "./gives"
import { NIGHT } from "./numbers"
import { besideBeds } from "./places"
import type { LootId } from "./place"
import type { Freed, Night, NightNews, Town } from "./state"
import { beginStreet, type Street } from "./stepStreet"
import { TOWN } from "./theMap"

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
export const goOut = (state: GameState, town: Town): GameState => {
  const { step } = state
  const nights = town.nights + 1
  const { stock, kits } = packedKits(town, state.players.length)
  const { yard, night } = beginStreet(TOWN, {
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

/** Whether the baker is so near that they come in too. */
const comesIn = (baker: Freed | undefined): baker is Freed =>
  baker !== undefined &&
  (baker.does === "follows" || baker.does === "ducks") &&
  farBetween(baker, TOWN.home.starts[0]) <= NIGHT.baker.home

const isInDoor = ({ x, y }: Readonly<{ x: number; y: number }>) => {
  const { door } = TOWN.home
  return (
    x >= door.x &&
    x <= door.x + door.width &&
    y >= door.y &&
    y <= door.y + door.height
  )
}

const isFarOff = (place: Readonly<{ x: number; y: number }>) =>
  farBetween(place, middleOf(TOWN.home.door)) > NIGHT.away

/**
 * For how many steps now all who are up have stood in the door, and whether they go in: at
 * once if nobody is left behind, and if somebody is, only after a while.
 */
export const stepLeaving = ({
  yard,
  night,
}: Street): Readonly<{
  night: Pick<Night, "leaves" | "isAway">
  goesIn: boolean
}> => {
  const there = Object.values(yard.fighters).filter(({ away }) => !away)
  const up = there.filter(({ down }) => !down)
  const isAway = night.isAway ?? (up.some(isFarOff) || undefined)
  const away = isAway && { isAway }
  if (!isAway || up.length === 0 || !up.every(isInDoor))
    return { night: { ...away, leaves: 0 }, goesIn: false }
  const leaves = night.leaves + 1
  const follows =
    night.baker?.does === "follows" || night.baker?.does === "ducks"
  const leavesSomebody =
    up.length < there.length || (follows && !comesIn(night.baker))
  const long = leavesSomebody ? NIGHT.leaves : NIGHT.goesIn
  return { night: { ...away, leaves }, goesIn: leaves >= long }
}

const counted = (all: readonly LootId[], what: LootId) =>
  all.filter((each) => each === what).length

/** The inn's money and its shelves with all of this. */
const withBrought = (
  state: GameState,
  town: Town,
  brought: readonly LootId[],
  config: Config,
): Readonly<{ state: GameState; town: Town }> => {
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
  out: GameState,
  before: Town,
  night: Night,
  how: NightNews["kind"],
  config: Config,
): GameState => {
  const { yard, ...state } = out
  const { night: _, ...rest } = before
  void _
  const isIn = (id: string) => {
    const fighter = yard?.fighters[id]
    return how === "home" && fighter !== undefined && !fighter.down
  }
  const brought = Object.entries(night.packs).flatMap(([id, pack]) =>
    isIn(id) ? pack.filter((each) => !isArm(each)) : [],
  )
  // What they had before is no news.
  const had = (id: string) => rest.kept[id]?.arms ?? []
  const news = Object.entries(night.packs).flatMap(([id, pack]) =>
    isIn(id)
      ? pack.filter((each) => !isArm(each) || !had(id).includes(each))
      : [],
  )
  const kept = Object.entries(night.packs).flatMap(([id, pack]) => {
    const arms = pack.filter(isArm)
    const rounds = yard ? roundsOf(yard.fighters[id]) : NO_ROUNDS
    const isAny = arms.length > 0 || hasRounds(rounds)
    return isIn(id) && isAny ? [[id, { arms, rounds }] as const] : []
  })
  const began = timeOf({ ...state, step: night.began }, config)
  // After midnight it is still that evening's night.
  const day = dayOf(began - 4 * 60, config)
  const isBakerNew = how === "home" && comesIn(night.baker)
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
