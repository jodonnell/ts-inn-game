import type { World } from "@/src/sim/world"
import { MADE_BY_ARMORER, WARES } from "@/src/outside/town/sim/gives"
import { lineOf } from "@/src/outside/town/sim/lines"
import { packOf } from "@/src/outside/town/sim/packing"
import { RESCUED, TILE, type RescuedId } from "@/src/outside/town/sim/place"
import { CHEST } from "@/src/outside/town/sim/numbers"
import { wayToDesk } from "@/src/sim/beds"
import { lobbySeats } from "./places"
import { RESIDENTS, withRoomFor } from "./residents"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { afternoonInTown } from "./begin"
import { goOut } from "./leaving"
import type { WholeState } from "./state"

/*
 * Games to try out those who live at the inn in, each next to what it is about. None of them is
 * ever saved.
 */

type Begin = (
  world: World,
  options: Parameters<typeof afternoonInTown>[1],
) => WholeState

/** Everybody is out there already, beside the armorer, who has only to be freed. */
const besideArmorer: Begin = (world, options) => {
  const afternoon = afternoonInTown(world, options)
  const out = goOut(afternoon, afternoon.town!)
  const { x, y } = mapOf(options.map).people.armorer
  const yard = out.yard!
  const fighters = Object.fromEntries(
    Object.entries(yard.fighters).map(([id, fighter], i) => [
      id,
      { ...fighter, x: x - Math.round(1.1 * TILE), y: y + (i * 2 - 1) * 1000 },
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
      guest?.id !== teller
    )
  })
  if (room === undefined) return state
  const guests = state.guests.filter((guest) => guest.room !== room)
  return withRoomFor({ ...state, guests }, who, room)
}

/** What there is to spend, so that all that they do can be tried at once. */
const SPENDS = 200

/** The afternoon with all of them living at the inn, a broken blue heart for each player, and what the next takes. */
const allAtHome: Begin = (world, options) => {
  const afternoon = afternoonInTown(world, { ...options, hasKitchen: true })
  const seats = lobbySeats(world)
  const { teller: _, ...town } = afternoon.town!
  void _
  const residents = Object.fromEntries(
    RESCUED.map((who, i) => [
      who,
      { since: 0, place: seats[i].beside, thanked: options.players },
    ]),
  )
  const metal = MADE_BY_ARMORER.flatMap((each) =>
    Array.from({ length: WARES[each].needs.metal }, () => "metal" as const),
  )
  const people = Object.fromEntries(
    Object.entries(town.people).map(([id, each]) => [id, { ...each, blue: 0 }]),
  )
  const heard = RESCUED.flatMap((who) => {
    const { hears } = lineOf(RESIDENTS[who].tells)
    return [who, ...(hears ? [hears] : [])]
  })
  const state: WholeState = {
    ...afternoon,
    takenBefore: afternoon.takenBefore + SPENDS,
    town: {
      ...{ ...town, residents, people, heard: [...new Set(heard)] },
      chest: packOf([...metal, "flour"]),
    },
  }
  return RESCUED.reduce(housed, state)
}

/** What there is of money, and of metal, for a step of each gun and more. */
const FOR_GUNS = { money: 1500, metal: 18 } as const

/**
 * The same with everybody beside the armorer at his desk, with both guns that are found and a
 * broken blue heart. A nail gun that he had bettered was lost for good, and so costs half.
 */
const besideDesk: Begin = (world, options) => {
  const begins = allAtHome(world, options)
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
  "town-armorer": besideArmorer,
  "town-residents": allAtHome,
  "town-guns": besideDesk,
} as const satisfies Readonly<Record<string, Begin>>
