import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { closetOf, hallwayOf, spotOfWasher } from "@/src/sim/walkingWasher"
import { distance, middleOf, roomAt, type Place } from "@/src/sim/world"
import { at, DAY, fridayNight, HOUR, NOBODY_COMES } from "./saturday"

const { washer: rules, unitsPerTile: TILE } = CONFIG
const day = CONFIG.troubles.fromDay
const washerAt = day * DAY + 7 * HOUR
const CLOSET = closetOf(world)!
const HALLWAY = hallwayOf(world)!
const LOBBY = roomAt(world, world.desk)
const HOME = spotOfWasher(world)!
/** The middle of the hallway, along which it goes. */
const MIDDLE = middleOf(world.rooms[HALLWAY].floors[0])
const inLobby = middleOf(world.rooms[LOBBY].floors[0])

/** An inn without guests, a moment before it sets off, with players here. */
const before = (...places: Place[]): GameState => {
  const players = places.map((_, i) => `p${i + 1}`)
  const night = fridayNight(world, { players: players.length ? players : [] })
  return {
    ...at(night, washerAt - 1),
    ...NOBODY_COMES,
    guests: [],
    keys: Object.fromEntries(
      Object.keys(night.keys).map((room) => [room, "rack"]),
    ),
    players: places.map((place, i) => ({ id: players[i], place })),
    troubles: { random: 1, day, washerAt },
  }
}
const play = (
  start: GameState,
  isDone: (state: GameState) => boolean,
  most = 2000,
) => {
  const states = [start]
  while (!isDone(states.at(-1)!)) {
    if (states.length > most) throw new Error("It never came to that")
    states.push(tick(world, states.at(-1)!, {}))
  }
  return states
}
const isInHallway = ({ walker }: GameState) =>
  walker !== undefined && roomAt(world, walker.place) === HALLWAY

describe("the washer that walks", () => {
  it("shakes in the closet, throws the door open and goes along the hallway", () => {
    const states = play(before(inLobby), isInHallway)
    const came = states.find(({ walker }) => walker)!
    expect(came.walker!.place).toEqual(HOME)
    expect(roomAt(world, HOME)).toBe(CLOSET)
    const door = world.rooms[CLOSET].doors[0].id
    expect(came.doors[door]).toBe(false)
    expect(states.at(-1)!.doors[door]).toBe(true)
  })

  it("goes from door to door, bangs at each for a while, and never leaves the hallway", () => {
    const out = play(before(inLobby), isInHallway).at(-1)!
    let count = 0
    const states = play(out, () => (count += 1) > 1500)
    const banged = new Set<string>()
    for (const { walker } of states) {
      expect(roomAt(world, walker!.place)).toBe(HALLWAY)
      if (walker!.does !== "bangs") continue
      const [near] = Object.entries(world.guestRooms).toSorted(
        ([, one], [, other]) =>
          distance(one.hallwayEntrance, walker!.place) -
          distance(other.hallwayEntrance, walker!.place),
      )
      banged.add(near[0])
    }
    expect(banged.size).toBeGreaterThan(1)
    expect(states.filter((state) => stateOf(state, world) !== state)).toEqual(
      [],
    )
  })
})
void [rules, TILE, MIDDLE]
