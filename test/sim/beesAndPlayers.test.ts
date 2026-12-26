import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { releaseBees } from "@/src/sim/bees"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { frontDoorOf } from "@/src/sim/visitor"
import { insideFrontDoor } from "@/src/sim/ways"
import { distance, type Place } from "@/src/sim/world"
import { DOOR, goTo } from "./bots"
import { morning } from "./downstairs"

const TILE = CONFIG.unitsPerTile
const HALL_DOOR = world.rooms.lobby.doors.find(
  ({ to }) => to.room === "hallway",
)!.id
const INSIDE = insideFrontDoor(world)!
const cup = { "cup-1": { kind: "carried" as const, by: "ann" } }
const start = (place: Place = world.desk): GameState => ({
  ...morning({ rooms: [], players: { ann: place } }),
  cups: cup,
})
const withBees = (state: GameState, place: Place): GameState => ({
  ...state,
  bees: { place, random: 1, rests: CONFIG.bees.rests.to },
})
const WEST: PlayerInput = { ...NO_INPUT, moveX: -1 }
const wentIn = (state: GameState, input = WEST) =>
  distance(
    tick(world, state, { ann: input }).players[0].place,
    state.players[0].place,
  )

describe("a player among bees", () => {
  it("is slower, walking and running, but never held, and keeps what they carry", () => {
    const state = start(INSIDE)
    const among = withBees(state, INSIDE)
    for (const input of [WEST, { ...WEST, runs: true as const }]) {
      expect(wentIn(among, input)).toBeLessThan(wentIn(state, input))
      expect(wentIn(among, input)).toBeGreaterThan(0)
    }
    expect(tick(world, among, { ann: WEST }).cups).toEqual(cup)
    const far = { x: INSIDE.x - 4 * TILE, y: INSIDE.y }
    expect(wentIn(withBees(state, far))).toBe(wentIn(state))
  })

  it("yelps now and then, and not over what they are saying", () => {
    let state = start()
    const said = new Set<string | undefined>()
    for (let i = 0; i < 2 * CONFIG.bees.stingsEvery; i += 1) {
      state = tick(world, withBees(state, world.desk), {})
      said.add(state.players[0].said?.choice)
      expect(stateOf(state, world)).toBe(state)
    }
    expect(said).toEqual(new Set([undefined, "beeOuch"]))
  })

  it("has an idea what bees want as they come in", () => {
    const { players } = releaseBees(world, start())
    expect(players[0].said?.choice).toBe("beesLikeSugar")
  })

  it("sees them off once they are out", () => {
    const { to } = frontDoorOf(world)!
    const place = world.rooms[to.room].markers[to.marker]
    const out = tick(world, withBees(start(), place), {})
    expect(out.players[0].said?.choice).toBe("andStayOut")
  })

  it("can lead them out alone, from the hallway, with a coffee in hand", () => {
    const hall = world.guestRooms["room-1"].hallwayEntrance
    const { doors, ...inside } = withBees(start(hall), hall)
    const onWay = { [DOOR.id]: true, [HALL_DOOR]: true }
    let state: GameState = { ...inside, doors: { ...doors, ...onWay } }
    const outside = world.rooms[DOOR.to.room].markers[DOOR.to.marker]
    const most = 2 * 60 * CONFIG.stepsPerSecond
    let steps = 0
    // Waits for them where they no longer follow closely, as a player would
    while (state.bees && !state.bees.leaves) {
      const [{ place }] = state.players
      const isAhead = distance(place, state.bees.place) > 5 * TILE
      const input = isAhead ? NO_INPUT : goTo(state, outside)
      state = tick(world, state, { ann: input })
      steps += 1
      expect(steps).toBeLessThan(most)
    }
    expect(state.cups).toEqual(cup)
  })
})
