import { CONFIG, type Config } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import type { Place } from "@/src/sim/world"
import { morning } from "./downstairs"

/*
 * Evenings in an inn whose bar is open, with a few guests who are up in their rooms and have
 * nothing to do on the next day.
 */

export const BAR = world.bar!
const { markers } = world.rooms[BAR]
/** Where one tends the bar, and where one comes in. */
export const BEHIND = markers.behind
export const AT_DOOR = markers.entrance
export const { opens, closes } = CONFIG.bar

const NOBODY = { ...CONFIG.bar.town.come, most: 0 }
/** Nothing else has guests leave their rooms, or go to bed early, and nobody comes from the town. */
export const QUIET: Config = {
  ...CONFIG,
  restless: { ...CONFIG.restless, goFrom: CONFIG.restless.full + 1 },
  bar: { ...CONFIG.bar, town: { ...CONFIG.bar.town, come: NOBODY } },
}
export const ROOMS = Object.keys(world.guestRooms).slice(0, 5)

type Evening = Readonly<{
  minutes?: number
  rooms?: readonly string[]
  change?: Partial<Guest>
  players?: Readonly<Record<string, Place>>
  opensOn?: number
  seed?: number
}>

/** The bar at so many minutes of the first day, with ann behind the counter. */
export const evening = ({
  minutes = opens,
  rooms = ROOMS,
  change = {},
  players = { ann: BEHIND },
  opensOn = 0,
  seed = 1,
}: Evening = {}): GameState => {
  const state = morning({ rooms, minutes, players, seed })
  const guests = state.guests.map((guest): Guest => {
    const { shift: _, outing: __, ...others } = guest
    void [_, __]
    return {
      ...{ ...others, purpose: "rest", decided: 0 },
      tired: { ...guest.tired, level: 0, at: minutes, isFalling: false },
      ...change,
    }
  })
  return {
    ...state,
    guests,
    innOwns: [...state.innOwns, "bar"],
    bar: { opensOn },
  }
}

/** Somebody who sits at a stool or a table, and waits for this drink since this step. */
export const waiting = (
  state: GameState,
  index = 0,
  visit: Partial<NonNullable<Guest["bar"]>> = {},
  seat = world.barSeats![index],
): GameState => ({
  ...state,
  guests: state.guests.map((guest, i): Guest => {
    if (i !== index) return guest
    const { busyUntil: _, ...others } = guest
    void _
    return {
      ...others,
      ...{ plan: "sit", doing: "sitting", seat: seat.id, place: seat.down },
      bar: { day: 0, most: 3, wants: "whiskey", since: state.step, ...visit },
    }
  }),
})
