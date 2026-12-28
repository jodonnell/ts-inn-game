import { expect, it } from "vitest"
import { createEars, type Loop, type Sound } from "@/src/session/sounds"
import { CONFIG } from "@/src/sim/config"
import { serveDinner } from "@/src/sim/dinner"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { morning } from "../sim/downstairs"

/* What is heard of a hot dinner in the lobby. */

const START = 18.5 * 60
const ROOMS = ["room-1", "room-2", "room-4"]
const upstairs = innWorld.guestRooms["room-4"].guestDestination
const start = morning({ rooms: ROOMS, minutes: START })
/** So many of them sit at it. */
const eating = (state: GameState, many: number): GameState => ({
  ...state,
  step: state.step + 1,
  guests: state.guests.map((guest, i) =>
    i >= many
      ? guest
      : {
          ...{ ...guest, plan: "sit", doing: "sitting" },
          ...{ seat: innWorld.seats[i].id, place: innWorld.seats[i].down },
        },
  ),
})
const heardIn = (states: readonly GameState[], place = innWorld.desk) => {
  const played: Sound[] = []
  const loops: Partial<Record<Loop, number>> = {}
  const listen = createEars({
    ...{ world: innWorld, playerId: "ann", hush() {} },
    play: (sound) => played.push(sound),
    loop: (name, loudness) => {
      loops[name] = loudness
    },
  })
  for (const state of states)
    listen({ ...state, players: [{ id: "ann", place }] })
  return { played, loops }
}

it("has those at dinner talk, louder the more they are, near them", () => {
  const served = serveDinner(start, CONFIG)
  const loud = (many: number, place = innWorld.desk) =>
    heardIn([served, eating(served, many)], place).loops.murmur!
  expect(loud(0)).toBe(0)
  expect(loud(1)).toBeGreaterThan(0)
  expect(loud(3)).toBeGreaterThan(loud(1))
  expect(loud(3, upstairs)).toBeLessThan(loud(3) / 2)
  // Who only sits there on another evening keeps to themselves.
  expect(heardIn([start, eating(start, 3)]).loops.murmur).toBe(0)
})

it("has the bell ring once for all to come, and a cup clink as each sits down", () => {
  const served = serveDinner(start, CONFIG)
  const sitting = (many: number, step: number) => {
    const state = eating(served, many)
    const guests = state.guests.map((guest, i) =>
      i < many ? { ...guest, dined: START } : guest,
    )
    return { ...state, guests, step: served.step + step }
  }
  const states = [start, served, sitting(1, 1), sitting(1, 2), sitting(2, 3)]
  const { played } = heardIn(states)
  expect(played.filter((sound) => sound === "bell")).toHaveLength(1)
  expect(played.filter((sound) => sound === "clink")).toHaveLength(2)
})

it("has the bell ring three times for the first of all", () => {
  const served = serveDinner(start, CONFIG, true)
  const states = Array.from({ length: 400 }, (_, i) => ({
    ...served,
    step: served.step + i,
  }))
  const { played } = heardIn([start, ...states])
  expect(played.filter((sound) => sound === "bell")).toHaveLength(3)
})
