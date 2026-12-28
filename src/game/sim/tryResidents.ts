import type { World } from "@/src/sim/world"
import { MADE_BY_ARMORER, WARES } from "@/src/outside/town/sim/gives"
import { lineOf } from "@/src/outside/town/sim/lines"
import { packOf } from "@/src/outside/town/sim/packing"
import { RESCUED, TILE, type RescuedId } from "@/src/outside/town/sim/place"
import { CHEST } from "@/src/outside/town/sim/numbers"
import { wayToDesk } from "@/src/sim/beds"
import { lobbySeats } from "./places"
import { RESIDENTS, roomOf, withRoomFor } from "./residents"
import { todayOf } from "@/src/sim/clock"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { afternoonInTown } from "./begin"
import { FIRST_DAY, TOWN_CONFIG } from "./config"
import { grow } from "@/src/sim/wings"
import { MINUTES_PER_DAY } from "@/src/shared/sim/pace"
import { goOut } from "./leaving"
import type { WholeState } from "./state"
import { STORIES } from "./stories/residents"
import { REGULAR } from "./stories/regulars"
import type { Regular, RegularId, StoryId } from "./stories/state"
import { comingBack } from "./stories/visits"

/*
 * Games to try out those who live at the inn in, each next to what it is about. None of them is
 * ever saved.
 */

type Begin = (
  world: World,
  options: Parameters<typeof afternoonInTown>[1],
) => WholeState

/** The state with these brought home already, who wait in the lobby, and all heard that they tell. */
export const withHome = (
  world: World,
  state: WholeState,
  all: readonly RescuedId[],
): WholeState => {
  const seats = lobbySeats(world)
  const thanked = state.players.map(({ id }) => id)
  const residents = Object.fromEntries(
    all.map((who, i) => [who, { since: 0, place: seats[i].beside, thanked }]),
  )
  const heard = all.flatMap((who) => {
    const { hears } = lineOf(RESIDENTS[who].tells)
    return [who, ...(hears ? [hears] : [])]
  })
  const town = { ...state.town!, residents, heard: [...new Set(heard)] }
  return { ...state, town }
}

/**
 * Everybody is out there already, beside one of them, who has only to be freed. Those who are found
 * before are at home.
 */
const beside =
  (who: RescuedId): Begin =>
  (world, options) => {
    const before = RESCUED.slice(0, RESCUED.indexOf(who))
    const afternoon = withHome(world, afternoonInTown(world, options), before)
    const out = goOut(afternoon, afternoon.town!)
    const { x, y } = mapOf(options.map).people[who]
    const yard = out.yard!
    const fighters = Object.fromEntries(
      Object.entries(yard.fighters).map(([id, fighter], i) => [
        id,
        {
          ...fighter,
          x: x - Math.round(1.1 * TILE),
          y: y + (i * 2 - 1) * 1000,
        },
      ]),
    )
    return { ...out, yard: { ...yard, fighters } }
  }

/** The state with a room for one of them, whose guest never came. */
const housed = (state: WholeState, who: RescuedId): WholeState => {
  const { teller } = state.town!
  const room = Object.keys(state.keys).find((each) => {
    const guest = state.guests.find((one) => one.room === each)
    return (
      !state.closedRooms.includes(each) &&
      !state.livedIn?.[each] &&
      (guest === undefined || guest.id !== teller)
    )
  })
  if (room === undefined) return state
  const guests = state.guests.filter((guest) => guest.room !== room)
  return withRoomFor({ ...state, guests }, who, room)
}

/** What there is to spend, so that all that they do can be tried at once. */
const SPENDS = 200

/** Who lives there by then. */
const AT_HOME: readonly RescuedId[] = ["armorer", "baker"]

/** The afternoon with both of them living at the inn, a broken blue heart for each player, and what the next takes. */
const bothAtHome: Begin = (world, options) => {
  const afternoon = afternoonInTown(world, { ...options, hasKitchen: true })
  const { teller: _, ...town } = withHome(world, afternoon, AT_HOME).town!
  void _
  const metal = MADE_BY_ARMORER.flatMap((each) =>
    Array.from({ length: WARES[each].needs.metal }, () => "metal" as const),
  )
  const people = Object.fromEntries(
    Object.entries(town.people).map(([id, each]) => [id, { ...each, blue: 0 }]),
  )
  const state: WholeState = {
    ...afternoon,
    takenBefore: afternoon.takenBefore + SPENDS,
    town: {
      ...{ ...town, people },
      chest: packOf([...metal, "flour"]),
    },
  }
  return AT_HOME.reduce(housed, state)
}

/** Shortly before the chef sets out breakfast, and those who clean begin. */
const MORNING = FIRST_DAY * MINUTES_PER_DAY + 8 * 60 + 15

/** The morning with everybody whom one can find living at the inn, which has all its wings, and with work for them. */
const allAtHome: Begin = (world, options) => {
  const wings = Object.fromEntries(
    Object.keys(world.wings ?? {}).map((name) => [
      name,
      { opensOn: FIRST_DAY },
    ]),
  )
  const morning = afternoonInTown(world, options, TOWN_CONFIG, {
    begins: MORNING,
    prepare: (state) => ({ ...state, webs: {} }),
  })
  const { state } = grow(world, { ...morning, wings }, TOWN_CONFIG)
  const all = RESCUED.reduce(housed, withHome(world, state, RESCUED))
  // They stay, but have nothing to tell any more.
  const { teller: _, ...town } = all.town!
  void _
  return { ...all, town }
}

/** The same, with the first of what one of them wants done, and the second to be told now. */
const wantsSecond =
  (story: StoryId): Begin =>
  (world, options) => {
    const state = bothAtHome(world, options)
    const { who, steps } = STORIES[story]
    const day = todayOf(state, TOWN_CONFIG)
    const town = state.town!
    const own = town.residents[who]!
    // Where they stay for a while
    const room = roomOf(state, who)!
    const work = RESIDENTS[who].worksAt?.(world, TOWN_CONFIG, room, state)
    const place = work?.beside ?? own.place
    const people = Object.fromEntries(
      Object.entries(town.people).map(([id, each]) => [
        id,
        { ...each, blue: 1 },
      ]),
    )
    return {
      ...state,
      players: state.players.map((each) => ({ ...each, place })),
      town: {
        ...{ ...town, people },
        residents: { ...town.residents, [who]: { ...own, place } },
        stories: {
          last: day,
          residents: { [story]: { step: 1, does: "asks", since: day } },
          made: [steps[0].leaves],
        },
      },
    }
  }

/** When somebody comes back, for their evening to be soon. */
const COMES_BACK = FIRST_DAY * MINUTES_PER_DAY + 16 * 60 + 30

/**
 * One of those who come back on the way in for the second time, after a first that went well, with
 * everybody behind the desk, and a blanket in the chest for whoever wants one.
 */
const backAgain =
  (id: RegularId): Begin =>
  (world, options) => {
    const { x, y, width, height } = world.counter!.behind
    // An inn with rooms to give, in which nothing is wrong
    const afternoon = afternoonInTown(world, options, TOWN_CONFIG, {
      begins: COMES_BACK,
      prepare: (state) => ({ ...state, webs: {} }),
    })
    const day = todayOf(afternoon, TOWN_CONFIG)
    const away: Regular = {
      ...{ visits: 1, does: "away", last: "well" },
      day: day - REGULAR.apart,
    }
    const stories = {
      last: day,
      residents: {},
      made: [],
      regulars: { [id]: away },
    }
    const town = {
      ...afternoon.town!,
      ...{ stories, chest: packOf(["blanket"]) },
    }
    const place = {
      x: x + Math.floor(width / 2),
      y: y + Math.floor(height / 2),
    }
    const players = afternoon.players.map(({ talk: _, ...each }) => {
      void _
      return { ...each, place }
    })
    // Nobody else waits for a room, nor do their bags.
    const guests = afternoon.guests.filter(({ room }) => room !== null)
    const luggage = Object.fromEntries(
      Object.entries(afternoon.luggage).filter(([bag]) =>
        guests.some(({ id }) => bag.endsWith(`-${id}`)),
      ),
    )
    const state = { ...afternoon, players, guests, luggage, town }
    return comingBack(world, state, id, TOWN_CONFIG)
  }

/** What there is of money, and of metal, for a step of each gun and more. */
const FOR_GUNS = { money: 1500, metal: 18 } as const

/**
 * The same with everybody beside the armorer at his desk, with both guns that are found and a
 * broken blue heart. A nail gun that he had bettered was lost for good, and so costs half.
 */
const besideDesk: Begin = (world, options) => {
  const begins = bothAtHome(world, options)
  const town = begins.town!
  const room = Object.keys(begins.livedIn!).find(
    (each) => begins.livedIn![each] === "armorer",
  )!
  const desk = wayToDesk(world, room)!
  const armorer = { ...town.residents.armorer!, place: desk.down }
  const guns = packOf(["shotgun", "nailer"])
  const { players } = options
  return {
    ...begins,
    takenBefore: begins.takenBefore + FOR_GUNS.money,
    // E would be for whatever lies there.
    litter: Object.fromEntries(
      Object.keys(begins.litter).map((id) => [id, { kind: "putAway" }]),
    ),
    players: begins.players.map((each) => ({ ...each, place: desk.beside })),
    town: {
      ...{ ...town, made: { nailer: [1] } },
      residents: { ...town.residents, armorer },
      chest: packOf(
        Array.from({ length: FOR_GUNS.metal }, () => "metal" as const),
        CHEST,
      ),
      packs: Object.fromEntries(players.map((id) => [id, guns])),
      people: Object.fromEntries(
        Object.entries(town.people).map(([id, each]) => [
          id,
          { ...each, arms: ["shotgun", "nailer"] as const },
        ]),
      ),
    },
  }
}

/** By what they are asked for in the address: see newGame.ts. */
export const RESIDENT_TRIALS = {
  "town-armorer": beside("armorer"),
  "town-sally": beside("sally"),
  "town-staff": allAtHome,
  "town-residents": bothAtHome,
  "town-ambrose-2": wantsSecond("ambrose"),
  "town-basil-2": wantsSecond("basil"),
  "town-silas-2": backAgain("silas"),
  "town-kevin-2": backAgain("kevin"),
  "town-judith-2": backAgain("judith"),
  "town-hugo-2": backAgain("hugo"),
  "town-stanley-2": backAgain("stanley"),
  "town-guns": besideDesk,
} as const satisfies Readonly<Record<string, Begin>>
