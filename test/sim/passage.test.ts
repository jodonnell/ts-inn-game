import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { isBoardedUp, kitchenDoorOf, passageDoorOf } from "@/src/sim/doors"
import { interactionsOf } from "@/src/sim/interaction"
import { isClosed } from "@/src/sim/openRooms"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { walkTowards } from "@/src/sim/strolling"
import { isStuck } from "@/src/sim/walking"
import { roundThings } from "@/src/sim/ways"
import { roomAt, type Place } from "@/src/sim/world"
import { emptyInn } from "./sallysDay"
import { HOUR } from "./saturday"

/*
 * The passage in front of the lobby, which the kitchen is off: see passage.ts. It is shut
 * with boards for as long as all that is off it is.
 */

const TODAY = 2
const PASSAGE = world.passage!
const LOBBY = roomAt(world, world.desk)
const door = passageDoorOf(world)!
const { markers } = world.rooms[PASSAGE]

const inn = (opensOn: number | null, place: Place): GameState => ({
  ...emptyInn(TODAY, 12 * HOUR),
  kitchen: opensOn === null ? null : { opensOn },
  innOwns: opensOn === null ? [] : ["kitchen"],
  players: [{ id: "ann", place }],
})
const beforeDoor = world.rooms[LOBBY].markers[door.to.marker]

describe("the passage", () => {
  it("is what the door in the front wall of the lobby leads to, and the kitchen is off it", () => {
    expect(door.to.room).toBe(LOBBY)
    expect(world.rooms[LOBBY].doors.map(({ to }) => to.room)).toContain(PASSAGE)
    expect(kitchenDoorOf(world)!.to.room).toBe(PASSAGE)
    expect(world.rooms[world.kitchen!].doors).toHaveLength(1)
  })

  it("is boarded up until the kitchen is open", () => {
    for (const opensOn of [null, TODAY + 1, TODAY]) {
      const isShut = opensOn !== TODAY
      const state = inn(opensOn, beforeDoor)
      expect(stateOf(state, world)).toBe(state)
      expect(isClosed(world, state, PASSAGE)).toBe(isShut)
      expect(isBoardedUp(world, state, door.id, CONFIG)).toBe(isShut)
      const { tap } = interactionsOf(world, state, state.players[0], CONFIG)
      expect(tap?.kind === "door" && tap.door === door.id).toBe(!isShut)
    }
  })

  it("has nobody in it, nor its door open, before that", () => {
    expect(stateOf(inn(null, markers["lobby-door"]), world)).toBeNull()
    const state = inn(null, beforeDoor)
    const doors = { ...state.doors, [door.id]: true }
    expect(stateOf({ ...state, doors }, world)).toBeNull()
  })

  it("has guests go round the corner of its wall, to and from each of its doors", () => {
    const places = Object.values(markers)
    for (const from of places)
      for (const to of places.filter((each) => each !== from)) {
        let place = from
        for (let steps = 0; place !== to; steps += 1) {
          expect(steps).toBeLessThan(20 * CONFIG.stepsPerSecond)
          expect(isStuck(place, world.rooms[PASSAGE], CONFIG)).toBe(false)
          const next = roundThings(world, PASSAGE, place, to, CONFIG)
          place = walkTowards(place, next, CONFIG).end
        }
      }
  })

  it("keeps breakfast for no longer than a small part of what it stays hot for", () => {
    const [from, to] = [markers["lobby-door"], markers["kitchen-door"]]
    const far = Math.abs(to.x - from.x) + Math.abs(to.y - from.y)
    const longer = world.rooms[world.kitchen!].y - world.rooms[PASSAGE].y
    const steps = (far + longer) / CONFIG.playerSpeed
    expect(steps).toBeLessThan(stepsIn(CONFIG.breakfast.coldAfter, CONFIG) / 8)
  })
})
