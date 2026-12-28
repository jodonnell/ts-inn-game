import { whatIn } from "@/src/outside/town/sim/packing"
import { comeBack } from "@/src/sim/away"
import {
  MINUTES_PER_DAY,
  dayOf,
  minutesIntoDay,
  stepsIn,
  timeOf,
} from "@/src/sim/clock"
import { CALLER } from "@/src/sim/booked"
import { withoutCall } from "@/src/sim/bookings"
import { isLostAndNeeded } from "./projects"
import type { Config } from "@/src/sim/config"
import { payWages, withEarned } from "@/src/sim/money"
import {
  hasRounds,
  NO_ROUNDS,
  roundsOf,
} from "@/src/outside/combat/sim/raid/kit"
import type { Player } from "@/src/sim/state"
import { isArm } from "@/src/outside/town/sim/arming"
import { leftBehind } from "@/src/outside/town/sim/bags"
import { putAway } from "@/src/outside/town/sim/chest"
import {
  FOUND,
  LOOT,
  OWN_PLACES,
  placesIn,
  USED_UP,
} from "@/src/outside/town/sim/gives"
import { DAY } from "@/src/outside/town/sim/hours"
import { comesIn } from "@/src/outside/town/sim/leaving"
import type { LootId } from "@/src/outside/town/sim/place"
import { TOWN_CONFIG } from "./config"
import { beforeOf } from "./meanwhile"
import { besideBeds, insideDoor } from "./places"
import type { Night } from "@/src/outside/town/sim/state"
import { momentOf } from "@/src/shared/sim/state"
import { beginStreet } from "@/src/outside/town/sim/stepStreet"
import { leftOf } from "@/src/outside/town/sim/trips"
import { mapOf } from "@/src/outside/town/sim/theMap"
import type { World } from "@/src/sim/world"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import { withTips } from "./barter"
import { packAtHome } from "./storeroom"
import { afterTrip, soughtOn } from "./events/seeking"
import type { NightNews, Town, WholeState } from "./state"

/* From the inn into the street, and back home. */

/** What nobody is at out there, nor asleep. */
const LEAVES = [
  ...(["talk", "workIn", "tired", "puffs"] as const),
  ...(["reads", "page", "inBed", "sleepsUntil"] as const),
]

const upAndAbout = (player: Player): Player => {
  const rest: Partial<Player> = { ...player }
  for (const each of LEAVES) delete rest[each as keyof typeof rest]
  return rest as Player
}

/** The state with all players out in the street, on the first trip of all if so. */
export const goOut = (
  state: WholeState,
  town: Town,
  isFirst = false,
): WholeState => {
  const step = momentOf(state)
  const day = dayOf(timeOf(state, TOWN_CONFIG), TOWN_CONFIG)
  const before = town.today?.day === day ? town.today : undefined
  const nights = town.nights + (before ? 0 : 1)
  const trips = (before?.trips ?? 0) + 1
  // What lies there goes by the first of them.
  const which = trips === 1 ? "night" : `trip ${trips}`
  const { yard, night } = beginStreet(mapOf(town.map), {
    ...{ seed: chance(town.seed, which, nights, 2 ** 32), step },
    ...(before?.left && { left: before.left }),
    players: state.players.map(({ id }) => ({
      ...{ id, meals: town.meals[id] ?? [] },
      ...(town.kept[id] && { kept: town.kept[id] }),
      pack: packAtHome(town, id),
    })),
    ...{ isFirst, owns: town.owns, places: placesIn(town.owns) },
    ...{ isBakerHome: town.baker !== undefined, bags: town.bags },
    // What the inn uses up is there each night, and so is medicine until it is given. What was
    // lost before it was built in is there again.
    had: town.had.filter(
      (each) =>
        !USED_UP.includes(each) &&
        !isLostAndNeeded({ ...state, town }, each, TOWN_CONFIG) &&
        (each !== "medicine" ||
          town.stock.medicine > 0 ||
          town.patient?.since !== undefined),
    ),
  })
  const { waits: _, news: __, errands: ___, looks: ____, ...kept } = town
  void [_, __, ___, ____]
  const { bread, ...rest } = kept
  const isCalled = state.players.some(({ talk }) => talk?.guest === CALLER)
  const loaves = (bread?.loaves ?? 0) + town.carries.length
  return {
    ...{ ...state, yard, players: state.players.map(upAndAbout) },
    ...(isCalled && { bookings: withoutCall(state.bookings) }),
    town: {
      ...rest,
      // What they had in hand is there for others.
      ...(bread && { bread: { ...bread, loaves } }),
      bags: [],
      nights,
      today: { day, trips },
      before: beforeOf(state, TOWN_CONFIG),
      ...soughtOn(state, town, withTips(night, town.tips)),
      talks: {},
      rests: [],
      carries: [],
    },
  }
}

const counted = (all: readonly LootId[], what: LootId) =>
  all.filter((each) => each === what).length

/** The inn's money and its shelves with all of this that isn't for the chest. */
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
      town.stock[each] +
        (OWN_PLACES.includes(each) ? counted(brought, each) : 0),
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

/** All else in the chest, as far as there is room, and the rest still in the backpacks. */
const withStored = (
  town: Town,
  packs: Night["packs"],
  isIn: (id: string) => boolean,
): Town => {
  let { chest } = town
  const left = Object.entries(packs).map(([id, all]) => {
    if (!isIn(id)) return [id, []] as const
    const pack = all.filter(
      ({ what }) => !FOUND[what].sold && !OWN_PLACES.includes(what),
    )
    const stored = putAway(chest, pack, (what) => !isArm(what))
    chest = stored.chest
    return [id, stored.pack] as const
  })
  return { ...town, chest, packs: Object.fromEntries(left) }
}

/** What of all this somebody didn't have before. */
const newIn = (all: readonly LootId[], before: readonly LootId[]) => {
  const had = [...before]
  return all.filter((each) => {
    const at = had.indexOf(each)
    if (at >= 0) had.splice(at, 1)
    return at < 0
  })
}

/** In bed, for the night to go by. */
const inBed = (
  world: World,
  player: Player,
  i: number,
  day: number,
): Player => {
  const beds = besideBeds(world)
  const place = beds[i % Math.max(1, beds.length)] ?? player.place
  return { ...upAndAbout(player), place, inBed: day }
}

/** Just inside the front door, for the day to go on. */
const inLobby = (
  world: World,
  player: Player,
  i: number,
  config: Config,
): Player => {
  const places = insideDoor(world, config)
  const place = places[i % Math.max(1, places.length)] ?? player.place
  return { ...comeBack(upAndAbout(player)), place }
}

/**
 * The state with all players at home, with what they had with them if they came through the door
 * by themselves. Those are up if it isn't midnight yet. All others are in bed: until the morning,
 * or by day only for some hours.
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
  const news = Object.entries(night.packs).flatMap(([id, pack]) =>
    isIn(id) ? newIn(whatIn(pack), whatIn(packAtHome(rest, id))) : [],
  )
  const kept = Object.entries(night.packs).flatMap(([id, pack]) => {
    const arms = whatIn(pack).filter(isArm)
    const rounds = yard ? roundsOf(yard.fighters[id]) : NO_ROUNDS
    const isAny = arms.length > 0 || hasRounds(rounds)
    return isIn(id) && isAny ? [[id, { arms, rounds }] as const] : []
  })
  const now = timeOf(state, config)
  const day = dayOf(now, config)
  const minute = minutesIntoDay(now, config)
  const isUp = (id: string) => isIn(id) && minute < DAY.midnight
  // Whoever fell sleeps for some hours, or until the morning if it is late.
  const awake = minute + DAY.sleeps
  const morning = MINUTES_PER_DAY + config.bedtime.wakeAt
  const slept = (awake < DAY.midnight ? awake : morning) - minute
  const sleepsUntil = state.step + Math.ceil(stepsIn(slept, config))
  const { state: paid, town: supplied } = withBrought(
    ...([state, rest, brought, config] as const),
  )
  const town = withStored(supplied, night.packs, isIn)
  const lying = paid.players.filter(({ id }) => !isUp(id))
  const isBakerNew = how === "home" && comesIn(mapOf(rest.map), night.baker)
  const players = paid.players.map((each, i) =>
    isUp(each.id)
      ? inLobby(world, each, i, config)
      : {
          ...inBed(world, each, lying.indexOf(each), day),
          ...(!isIn(each.id) && { sleepsUntil }),
        },
  )
  // The staff is paid as a day is over, which it is for who lies down until the morning.
  const isOver = lying.length > 0 && awake >= DAY.midnight
  const { spent } = isOver ? payWages(paid, day, config) : paid
  // The baker comes in with whoever is on their feet.
  const { place } = players.find(({ id }) => isUp(id)) ?? players[0]
  const fetched =
    how === "home" && comesIn(mapOf(rest.map), night.stray) && place
  const next = {
    ...{ ...paid, spent, players },
    town: {
      ...town,
      kept: Object.fromEntries(kept),
      ...(town.today && {
        today: { ...town.today, left: leftOf(mapOf(rest.map), night) },
      }),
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
  return afterTrip(next, fetched || null)
}
