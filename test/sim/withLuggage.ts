import { CONFIG } from "@/src/sim/config"
import { luggageSizeOf } from "@/src/sim/luggage"
import { innWorld as world } from "@/src/sim/rooms"
import { type GameState, type Guest } from "@/src/sim/state"
import type { Place } from "@/src/sim/world"
import { emptyInn } from "./sallysDay"
import { HOUR, NO_TROUBLE } from "./saturday"
import { awakeSince } from "./tired"
import { busyMorning } from "./busyMorning"

/*
 * An afternoon with a guest who has come with luggage, for tests of what becomes of it.
 */

export const OWNER = "guest-1"
export const SUITCASE = `suitcase-1-${OWNER}`
export const HOLDALL = `holdall-2-${OWNER}`
export const ROOM = "room-3"
export const OTHER_ROOM = "room-2"

const DAY_OF_IT = CONFIG.luggage.fromDay + 1
const someone = busyMorning(world, { seed: 1, players: ["ann"] }).guests.find(
  ({ plan }) => plan === "wait",
)!

/** Something of this id with its middle there, or as near as whole units go. */
export const lyingAt = (id: string, { x, y }: Place) => {
  const { width, height } = luggageSizeOf(id, CONFIG)
  return {
    kind: "floor",
    ...{ x: x - Math.floor(width / 2), y: y - Math.floor(height / 2) },
  } as const
}

/** A guest who came today, reads in the bed of their room, and stays for two nights. */
export const staying = (id = OWNER, room = ROOM): Guest => {
  const { hungover: _, ...guest } = someone
  void _
  const minutes = DAY_OF_IT * 24 * HOUR
  return {
    ...{ ...guest, id, room, plan: "stay", doing: "working", wet: false },
    ...{ cameLater: true, waited: 0, answer: undefined, mudLeft: undefined },
    ...awakeSince(minutes + 9 * HOUR),
    ...{ cameOn: DAY_OF_IT, checksOut: DAY_OF_IT + 2 },
    alarm: minutes + 2 * 24 * HOUR + 8 * HOUR,
    // Nothing to go out for
    decided: DAY_OF_IT,
    busyUntil: minutes + 23 * HOUR,
    place: world.guestRooms[room].guestDestination,
  } as Guest
}

/** With what is missing in a state left out, as it is in every game. */
const plain = <T>(data: T): T => JSON.parse(JSON.stringify(data)) as T

export const afternoon = (
  luggage: GameState["luggage"],
  change: Partial<GameState> = {},
): GameState => {
  const empty = emptyInn(DAY_OF_IT, 14 * HOUR)
  const { guests = [staying()] } = change
  return plain({
    ...empty,
    arrivals: { day: DAY_OF_IT, came: 9, due: [] },
    phone: { ...empty.phone, day: DAY_OF_IT },
    maid: { ...empty.maid, day: DAY_OF_IT },
    troubles: { ...NO_TROUBLE.troubles, day: DAY_OF_IT },
    keys: {
      ...empty.keys,
      ...Object.fromEntries(
        guests.flatMap(({ id, room, plan }) =>
          room !== null && plan !== "leave"
            ? [[room, { kind: "guest", id } as const]]
            : [],
        ),
      ),
    },
    ...change,
    ...{ guests, luggage },
  })
}

/** The same with a player at a place. */
export const withPlayerAt = (
  state: GameState,
  place: Place,
  id = "ann",
): GameState => ({
  ...state,
  players: [
    ...state.players.filter((each) => each.id !== id),
    { ...state.players.find((each) => each.id === id), id, place },
  ],
})
