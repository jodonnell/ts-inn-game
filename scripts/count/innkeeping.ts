import { UNITS_PER_TILE } from "@/src/shared/sim/pace"
import { actOf, type Act } from "@/src/game/sim/acts"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import type { EventLineId } from "@/src/game/sim/events/lines"
import { NEW_EVENTS } from "@/src/game/sim/events/list"
import { MENDS, WARES } from "@/src/outside/town/sim/gives"
import { DAY } from "@/src/outside/town/sim/hours"
import { pieceIn, bakesAt } from "@/src/game/sim/places"
import {
  residentsIn,
  RESIDENTS,
  roomOf,
  servesNow,
} from "@/src/game/sim/residents"
import { isBuyer } from "@/src/game/sim/selling"
import type { WholeState } from "@/src/game/sim/state"
import { chestIn, putAllAway } from "@/src/game/sim/storeroom"
import { placeOfTalker } from "@/src/game/sim/acts"
import { hasCart } from "@/src/sim/cart"
import { minutesIntoDay, timeOf } from "@/src/sim/clock"
import { isReadyToGive } from "@/src/sim/freeRooms"
import { keyCarriedBy } from "@/src/sim/keys"
import { allCarriedBy } from "@/src/sim/litter"
import { moneyOf } from "@/src/sim/money"
import { projectJobsIn } from "@/src/sim/projects"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { keptRoomsOf } from "@/src/sim/freeRooms"
import {
  isInStreet,
  middleOf,
  roomAt,
  type Place,
  type Rect,
} from "@/src/sim/world"
import type { Does, More, Target } from "./bot"
import { surplusOf } from "./surplus"
import { lacksOf } from "./lacks"
import { helpsInTown } from "./townHelps"
import type { Spot } from "./ways"

/*
 * What a bot sees to at the inn of a whole game with a town, besides what helpsInTown says: all
 * that days bring, what is built, brought, sold and handed over, and when somebody goes out.
 */

const config = TOWN_CONFIG

const boxAt = ({ x, y }: Place): Rect => ({
  ...{ x: x - 1, y: y - 1, width: 2, height: 2 },
})
/** Around somebody, as one talks to them from further off than E reaches: past the chair they sit in. */
const FROM_AFAR = 0.8 * UNITS_PER_TILE
const around = ({ x, y }: Place): Rect => ({
  ...{ x: x - FROM_AFAR, y: y - FROM_AFAR },
  ...{ width: 2 * FROM_AFAR, height: 2 * FROM_AFAR },
})
const spotAt = (at: Rect): Spot => ({
  room: roomAt(innWorld, middleOf(at)),
  at,
})

export const actAt = (
  state: GameState,
  id: string,
  place?: Place,
): Act | null => {
  const me = state.players.find((each) => each.id === id)!
  return actOf(
    ...([innWorld, state as WholeState] as const),
    { ...me, ...(place && { place }) },
    config,
  )
}

const target = (
  does: Does,
  of: string,
  id: string,
  places: readonly Rect[],
  isIt: (act: Act) => boolean,
): Target => ({
  ...{ does, of, spots: places.map(spotAt) },
  can: (_, place, state) => {
    const act = actAt(state, id, place)
    return act !== null && isIt(act)
  },
})
const urgent = (...of: Parameters<typeof target>): Target => ({
  ...target(...of),
  isUrgent: true,
})

/** What is worth going to somebody for: all else that they say comes of nothing, or again and again. */
const WORTH_HEARING: readonly EventLineId[] = [
  ...(["noMaskAsks", "noMaskThanks", "hoseFound", "wentOutThanks"] as const),
  ...(["feverAsks", "feverGets", "feverUp", "feverThirsts"] as const),
  ...(["bedForFuel", "bedForFood", "bedForMedicine", "bedForMetal"] as const),
]
const isWorthIt = (act: Act): boolean =>
  act.kind === "event" &&
  act.act.does === "talk" &&
  WORTH_HEARING.includes(act.act.line)

/** All that a day has brought and that waits for a player. */
const eventsFor = (state: WholeState, id: string): Target[] => {
  const { events } = state.town!
  if (!events) return []
  const said = NEW_EVENTS.flatMap(
    ({ talkers }) => talkers?.(innWorld, state, config, id) ?? [],
  ).filter(
    ({ line, place }) =>
      WORTH_HEARING.includes(line) && !isInStreet(innWorld, place),
  )
  const whos = [...new Set(said.map(({ who }) => who))]
  const { filter, pantry } = events
  const scrubber = pieceIn(innWorld, "scrubber")
  return [
    ...whos.map((who) =>
      urgent(
        ...(["event", `talk ${who}`, id] as const),
        said
          .filter((each) => each.who === who)
          .map(({ place }) => around(place)),
        isWorthIt,
      ),
    ),
    ...(filter && filter.doneAt === undefined && scrubber
      ? [
          urgent(
            ...(["event", "filter", id, [scrubber.area]] as const),
            (act) => act.kind === "event" && act.act.does === "clean",
          ),
        ]
      : []),
    ...(pantry?.does === "curls"
      ? [
          urgent(
            ...(["event", "pantry", id, [boxAt(pantry.place)]] as const),
            (act) => act.kind === "event" && act.act.does === "pickUp",
          ),
        ]
      : []),
  ]
}

/** They hear on whoever has begun to say something, or says something new as they are there. */
const talksFor = (state: WholeState, id: string): Target[] => {
  const { place } = state.players.find((each) => each.id === id)!
  const act = actAt(state, id)
  const isOn = (each: Act) =>
    each.kind === "goOn" || (each.kind === "event" && each.act.does === "goOn")
  return act && isOn(act)
    ? [urgent("desk", `a talk ${id}`, id, [boxAt(place)], isOn)]
    : []
}

/** Whoever has something to say to this player: who lives here, or a guest with a story. */
const newsFor = (state: WholeState, id: string): Target[] => {
  const town = state.town!
  const { teller } = town
  const whos = [
    ...(teller ? [teller] : []),
    ...residentsIn(town).flatMap(([who, one]) => {
      const { serves } = RESIDENTS[who]
      const isNew =
        !one.thanked.includes(id) ||
        (serves &&
          town.people[id].blue === undefined &&
          servesNow(state, who, config) !== null)
      return isNew ? [who] : []
    }),
  ]
  return whos.flatMap((who): Target[] => {
    const at = placeOfTalker(state, who)
    return at && !isInStreet(innWorld, at)
      ? [
          urgent(
            ...(["desk", `news ${who} ${id}`, id, [around(at)]] as const),
            (act) => act.kind === "talk" && act.who === who,
          ),
        ]
      : []
  })
}

/** A room for who lives here and has none: its key off the hook, and to them. */
const roomsFor = (state: WholeState, id: string): Target[] => {
  const town = state.town!
  const without = residentsIn(town).filter(
    ([who, one]) =>
      roomOf(state, who) === undefined && one.thanked.includes(id),
  )
  const [first] = without
  // With something in their arms, E puts that down, whoever is there.
  if (!first || allCarriedBy(state, id).length > 0) return []
  const [who, { place }] = first
  const held = keyCarriedBy(state.keys, id)
  const of = `a room for ${who}`
  if (held !== undefined)
    return isReadyToGive(innWorld, state, held)
      ? [
          urgent(
            ...(["event", of, id, [around(place)]] as const),
            (act) => act.kind === "giveRoom" && act.can,
          ),
        ]
      : []
  const kept = keptRoomsOf(innWorld, state)
  // The cheapest that is ready
  const [room] = Object.keys(innWorld.guestRooms)
    .filter(
      (each) =>
        state.keys[each] === "rack" &&
        !state.closedRooms.includes(each) &&
        !kept.includes(each) &&
        isReadyToGive(innWorld, state, each),
    )
    .toSorted((a, b) => config.roomPrices[a] - config.roomPrices[b])
  if (!room) return []
  const { room: at, ...slot } = innWorld.guestRooms[room].keySlot
  return [
    {
      ...{ does: "event", of, isUrgent: true, spots: [{ room: at, at: slot }] },
      can: ({ tap }) => tap?.kind === "takeKey" && tap.room === room,
    },
  ]
}

/** What the armorer mends, or makes if there is money and metal for it. */
const workFor = (state: WholeState, id: string): Target[] => {
  const { owns } = state.town!
  const armorer = state.town!.residents.armorer
  if (!armorer) return []
  const isIt = (act: Act) =>
    (act.kind === "mend" && act.can && moneyOf(state) >= 2 * MENDS) ||
    (act.kind === "buy" &&
      act.can &&
      !owns.includes(act.ware) &&
      moneyOf(state) >= WARES[act.ware].price + 40)
  return actAt(state, id, armorer.place) &&
    isIt(actAt(state, id, armorer.place)!)
    ? [target("event", `the armorer ${id}`, id, [around(armorer.place)], isIt)]
    : []
}

/** Bread to who would like some. */
const breadFor = (state: WholeState, id: string): Target[] => {
  const { bread, carries } = state.town!
  if (!bread || bread.wanted.length === 0) return []
  if (carries.includes(id))
    return bread.wanted.flatMap(({ guest }) => {
      const at = placeOfTalker(state, guest)
      return at
        ? [
            urgent(
              ...(["breakfast", `bread ${guest}`, id, [around(at)]] as const),
              (act) => act.kind === "giveBread",
            ),
          ]
        : []
    })
  const at = bakesAt(innWorld, config)
  return at && bread.loaves > 0
    ? [
        urgent(
          ...(["breakfast", "bread", id, [boxAt(at)]] as const),
          (act) => act.kind === "takeBread",
        ),
      ]
    : []
}

/** To the chest with what they have brought. */
const unpackingFor = (state: WholeState, id: string): Target[] => {
  const town = state.town!
  const chest = chestIn(innWorld)
  // What there is no room for stays where it is.
  if (!chest || putAllAway(town, id) === town) return []
  const isIt = (act: Act) => act.kind === "openChest"
  return [target("stores", `unpacks ${id}`, id, [chest], isIt)]
}

const buildingFor = (state: WholeState): Target[] => {
  const spots = Object.keys(innWorld.rooms).flatMap((room) =>
    projectJobsIn(innWorld, state, room, config).map((at) => ({ room, at })),
  )
  return spots.length === 0
    ? []
    : [
        {
          ...{ does: "builds", spots, holds: true },
          can: ({ hold }) => hold?.type === "project",
        },
      ]
}

const sellingFor = (state: WholeState, id: string): Target[] => {
  if (surplusOf(state, id).length === 0) return []
  const placesNow = (now: WholeState) =>
    now.guests
      .filter(
        (guest) =>
          isBuyer(now.town!, guest) && !isInStreet(innWorld, guest.place),
      )
      .map(({ place }) => around(place))
  const places = placesNow(state)
  if (places.length === 0) return []
  return [
    {
      ...target("sells", "sells", id, places, (act) => act.kind === "sell"),
      now: (next) => placesNow(next as WholeState).map(spotAt),
    },
  ]
}

export const isEmptyHanded = (state: GameState, id: string): boolean =>
  allCarriedBy(state, id).length === 0 &&
  !hasCart(state, id) &&
  keyCarriedBy(state.keys, id) === undefined

/** How somebody minds when to go out. */
export type Goes = Readonly<{
  /** For so many days they would have what the inn uses up. */
  daysAhead: number
  /** So many times a day at most, unless something can't wait. */
  trips: number
  /** Two of them go together. */
  together?: true
}>

/** They are back before the evening, and don't leave before breakfast. */
const HOURS = { from: 8 * 60, to: 20 * 60 + 30 }
/** Something that can't wait has them out at night too. */
const LATEST = DAY.closes - 100

export const mayGo = (
  state: WholeState,
  id: string,
  { daysAhead, trips, together }: Goes,
  wasOut: number,
): "now" | "soon" | null => {
  // First they put away what they have brought.
  const isUnpacked = putAllAway(state.town!, id) === state.town
  if (!isEmptyHanded(state, id) || !isUnpacked) return null
  const { wants, isDire } = lacksOf(state, daysAhead)
  const isOtherOut = state.players.some(
    (each) => each.id !== id && state.town!.people[each.id].at === "street",
  )
  if (isOtherOut && !together) return null
  const minute = minutesIntoDay(timeOf(state, config), config)
  if (isDire && minute < LATEST) return wasOut < trips + 1 ? "now" : null
  if (minute < HOURS.from || minute >= HOURS.to || wasOut >= trips) return null
  return wants.length > 0 ? "soon" : null
}

/** Through the front door: whoever is in the street is out on a trip. */
const outFor = (id: string, isUrgent: boolean, together?: true): Target => ({
  ...{ does: "leaves", of: together ? `a trip ${id}` : "a trip" },
  spots: [spotAt(boxAt(innWorld.wayOut!))],
  ...{ can: (_, place) => isInStreet(innWorld, place), waits: true },
  ...(isUrgent && { isUrgent }),
})

/** All of it for a player who goes out so. `wasOut` says how often they were, on this day. */
export const innkeeping = (goes: Goes, wasOut: () => number): More => ({
  targets(state, id) {
    const whole = state as WholeState
    const isNow = mayGo(whole, id, goes, wasOut()) === "now"
    return [
      ...talksFor(whole, id),
      ...helpsInTown.targets(state, id).filter(({ of }) => of !== "a talk"),
      ...eventsFor(whole, id),
      ...newsFor(whole, id),
      ...roomsFor(whole, id),
      ...breadFor(whole, id),
      ...unpackingFor(whole, id),
      ...(isNow ? [outFor(id, true, goes.together)] : []),
    ]
  },
  later(state, id) {
    const whole = state as WholeState
    const isSoon = mayGo(whole, id, goes, wasOut()) === "soon"
    return [
      ...workFor(whole, id),
      ...buildingFor(whole),
      ...sellingFor(whole, id),
      ...(isSoon ? [outFor(id, false, goes.together)] : []),
    ]
  },
  prefers(state, { offers }) {
    const { wants } = lacksOf(state as WholeState, goes.daysAhead)
    if (offers === "food" || offers === "water")
      return wants.includes(offers) ? 3 : 1
    return offers === "money" ? 2 : 1
  },
  // Any act but a word to somebody who has nothing new to say
  takesE: (state, id, place) => actAt(state, id, place) !== null,
})
