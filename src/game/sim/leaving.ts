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
import type { Player } from "@/src/sim/state"
import { isArm } from "@/src/outside/town/sim/arming"
import { leftBehind } from "@/src/outside/town/sim/bags"
import { putAway } from "@/src/outside/town/sim/chest"
import {
  blueWith,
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
import { asInStreet, atInn, without } from "./people"
import { besideBeds, insideDoor } from "./places"
import type { Night } from "@/src/outside/town/sim/state"
import {
  beginStreet,
  withMore,
  withoutThem,
  type Street,
} from "@/src/outside/town/sim/stepStreet"
import { leftOf } from "@/src/outside/town/sim/trips"
import { mapOf } from "@/src/outside/town/sim/theMap"
import type { Place, World } from "@/src/sim/world"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import { withTips } from "./barter"
import { packAtHome, storeOf } from "./storeroom"
import { afterTrip } from "./events/seeking"
import { newResident, nextToFind } from "./residents"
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

/** Which trip begins if somebody goes out now, and what those before it that day have left. */
const tripOf = (state: WholeState, { today, nights }: Town) => {
  const day = dayOf(timeOf(state, TOWN_CONFIG), TOWN_CONFIG)
  const before = today?.day === day ? today : undefined
  return {
    ...{ day, nights: nights + (before ? 0 : 1) },
    ...{ trips: (before?.trips ?? 0) + 1, left: before?.left },
  }
}

/** The blue hearts that somebody goes out with, if they have any. */
const blueOf = ({ people, owns }: Town, id: string) => {
  const { blue: left } = people[id]
  return left === undefined ? {} : { blue: { left, most: blueWith(owns) } }
}

/** The street as they come out into it: on a trip of their own, or that of who is out already. */
const streetFor = (
  state: WholeState,
  town: Town,
  goers: readonly string[],
  isFirst: boolean,
): Street => {
  const { step, yard } = state
  const map = mapOf(town.map)
  const going = {
    ...{ step, owns: town.owns, places: placesIn(town.owns) },
    players: goers.map((id) => ({
      ...blueOf(town, id),
      ...{ id, meals: town.meals[id] ?? [], pack: packAtHome(town, id) },
      ...{ hearts: town.people[id].hearts, kept: town.people[id] },
    })),
  }
  if (yard && town.night)
    return withMore(map, { yard, night: town.night }, going)
  const { nights, trips, left } = tripOf(state, town)
  // What lies there goes by the first of them.
  const which = trips === 1 ? "night" : `trip ${trips}`
  return beginStreet(map, {
    ...{ ...going, isFirst, ...(left && { left }) },
    seed: chance(town.seed, which, nights, 2 ** 32),
    captive: nextToFind(town),
    bags: town.bags,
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
}

/** The inn once these players have left whatever they were at, and what they had in hand. */
export const lettingGo = (
  state: WholeState,
  town: Town,
  ids: readonly string[],
): Readonly<{ state: WholeState; town: Town }> => {
  const { bread, looks = {}, ...rest } = town
  const stays = (id: string) => !ids.includes(id)
  const looksLeft = without(looks, ids)
  const carries = town.carries.filter(stays)
  const loaves = (bread?.loaves ?? 0) + town.carries.length - carries.length
  const isCalled = state.players.some(
    ({ id, talk }) => !stays(id) && talk?.guest === CALLER,
  )
  return {
    state: {
      ...state,
      ...(isCalled && { bookings: withoutCall(state.bookings) }),
    },
    town: {
      ...rest,
      // What they had in hand is there for others.
      ...(bread && { bread: { ...bread, loaves } }),
      ...(Object.keys(looksLeft).length > 0 && { looks: looksLeft }),
      talks: without(town.talks, ids),
      rests: town.rests.filter(stays),
      carries,
    },
  }
}

/**
 * The state with these players out in the street, on the first trip of all if so. If somebody
 * is out already, they are on the same trip from then on.
 */
export const goOut = (
  state: WholeState,
  town: Town,
  isFirst = false,
  goers: readonly string[] = state.players.map(({ id }) => id),
): WholeState => {
  const { yard, night } = streetFor(state, town, goers, isFirst)
  const isGoing = ({ id }: Player) => goers.includes(id)
  const left = lettingGo(state, town, goers)
  const { news = {}, ...rest } = left.town
  const newsLeft = without(news, goers)
  const { nights, trips, day } = tripOf(state, town)
  return {
    ...{ ...left.state, yard },
    players: state.players.map((each) =>
      isGoing(each) ? upAndAbout(each) : each,
    ),
    town: {
      ...rest,
      ...(!town.night && { nights, today: { day, trips }, bags: [] }),
      ...(Object.keys(newsLeft).length > 0 && { news: newsLeft }),
      before: {
        ...town.before,
        ...Object.fromEntries(
          goers.map((id) => [id, beforeOf(state, TOWN_CONFIG)]),
        ),
      },
      people: asInStreet(town.people, { yard, night }),
      // What they had as they went out, for what is new to be known once they are back
      packs: storeOf(town, Object.keys(town.people)).packs,
      // On a trip that goes on, what guests told of is there already, or was found.
      night: town.night ? night : withTips(night, town.tips),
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
  return {
    ...town,
    chest,
    packs: { ...town.packs, ...Object.fromEntries(left) },
  }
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

/** In a bed that nobody has, for the night to go by, or some hours. */
export const inBed = (
  world: World,
  player: Player,
  others: readonly Player[],
  day: number,
): Player => {
  const isTaken = ({ x, y }: Place) =>
    others.some(
      ({ inBed, place }) =>
        inBed !== undefined && place.x === x && place.y === y,
    )
  const beds = besideBeds(world)
  const place = beds.find((each) => !isTaken(each)) ?? beds[0] ?? player.place
  return { ...comeBack(upAndAbout(player)), place, inBed: day }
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
 * The state with these players at home, with what they had with them if they came through the
 * door by themselves. Those are up if it isn't midnight yet. All others are in bed: until the
 * morning, or by day only for some hours. The trip goes on for who is still out, and is over
 * with the last of them.
 */
export const comeIn = (
  world: World,
  out: WholeState,
  ids: readonly string[],
  how: NightNews["kind"],
  config: Config,
): WholeState => {
  const { yard: there, town: before, ...state } = out
  const street = { yard: there!, night: before!.night! }
  const { fighters } = street.yard
  const { night: _, ...rest } = before!
  void _
  const comes = (id: string) => ids.includes(id)
  const isIn = (id: string) => comes(id) && how === "home" && !fighters[id].down
  const packs = Object.fromEntries(
    Object.entries(street.night.packs).filter(([id]) => comes(id)),
  )
  const all = Object.entries(packs).filter(([id]) => isIn(id))
  const brought = all.flatMap(([, pack]) =>
    whatIn(pack).filter((each) => !isArm(each)),
  )
  // What they had before is no news.
  const isNew = all.flatMap(([id, pack]) =>
    newIn(whatIn(pack), whatIn(packAtHome(rest, id))),
  )
  // Whoever didn't come in by themselves has nothing any more.
  const people = ids.map((id) => {
    const { arms, rounds } = rest.people[id]
    const worn = fighters[id].blue
    // Whatever was made for them meanwhile is whole.
    const blue = worn && worn.left + blueWith(rest.owns) - worn.most
    return [
      id,
      isIn(id) ? atInn(arms, rounds, blue) : atInn([], undefined, blue),
    ]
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
  const town = withStored(supplied, packs, isIn)
  const map = mapOf(rest.map)
  const found = street.night.captive
  const rescued = ids.some(isIn) && comesIn(map, found) ? found.who : undefined
  const players = [...paid.players]
  players.forEach((each, i) => {
    if (!comes(each.id)) return
    players[i] = isUp(each.id)
      ? inLobby(world, each, i, config)
      : {
          ...inBed(world, each, players.toSpliced(i, 1), day),
          ...(!isIn(each.id) && { sleepsUntil }),
        }
  })
  // The staff is paid as a day is over, which it is for who lies down until the morning.
  const isDayOver = ids.some((id) => !isUp(id)) && awake >= DAY.midnight
  const { spent } = isDayOver ? payWages(paid, day, config) : paid
  // Whoever is brought home comes in with whoever is on their feet.
  const { place } =
    players.find(({ id }) => isUp(id)) ?? players.find(({ id }) => comes(id))!
  const news = ids.map((id) => [
    id,
    {
      ...{ kind: how, at: state.step, brought: isNew },
      ...(rescued && isIn(id) && { rescued }),
    },
  ])
  const isFetched = ids.some(isIn) && comesIn(map, street.night.stray)
  const { yard, night } = withoutThem(street, ids)
  const isOver = Object.keys(yard.fighters).length === 0
  const { captive, stray, ...nightOn } = night
  const next: WholeState = {
    ...{ ...paid, spent, players, ...(!isOver && { yard }) },
    town: {
      ...town,
      people: {
        ...rest.people,
        ...(Object.fromEntries(people) as Town["people"]),
      },
      ...(isOver
        ? town.today && {
            today: { ...town.today, left: leftOf(map, street.night) },
          }
        : {
            night: {
              ...nightOn,
              ...(!rescued && captive && { captive }),
              ...(!isFetched && stray && { stray }),
            },
          }),
      // Whatever still lay there as the trip ended is gone for good.
      bags: [...town.bags, ...leftBehind(street.yard, packs, isIn)],
      meals: without(town.meals, ids),
      ...(rescued && {
        residents: {
          ...town.residents,
          [rescued]: newResident(day + 1, place),
        },
      }),
      news: {
        ...town.news,
        ...(Object.fromEntries(news) as NonNullable<Town["news"]>),
      },
    },
  }
  return afterTrip(next, isFetched ? place : null, isOver)
}
