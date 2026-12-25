import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { swapPlayers } from "@/src/save/swap"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { doorOf } from "@/src/sim/doors"
import { interactionsOf } from "@/src/sim/interaction"
import { canPickUp, litterIn } from "@/src/sim/litter"
import {
  dropNumbers,
  hasItsNumber,
  numberIdOf,
  numberOn,
} from "@/src/sim/numbers"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { whereItGoes } from "@/src/sim/whereTo"
import { isStuck } from "@/src/sim/walking"
import { roomAt, type Place } from "@/src/sim/world"
import { at, DAY, fridayNight, HOUR, NO_TROUBLE } from "./saturday"
import { emptyInn, playUntil, withMess } from "./sallysDay"
import { PRESS } from "./states"

const ROOMS = Object.keys(world.guestRooms)
const [ONE, OTHER] = ROOMS
const entranceOf = (room: string) => world.guestRooms[room].hallwayEntrance
const HALLWAY = roomAt(world, entranceOf(ONE))

/** An empty inn at noon, with a player in it, whose numbers are all on their doors. */
const quiet = (place: Place = entranceOf(ONE)): GameState => {
  const night = at(fridayNight(world), DAY + 12 * HOUR)
  return {
    ...{ ...night, guests: [] },
    // As if that had been drawn already for the day
    troubles: { ...NO_TROUBLE.troubles, day: 1 },
    keys: Object.fromEntries(ROOMS.map((room) => [room, "rack"])),
    players: night.players.map((player) => ({ ...player, place })),
  }
}
const fallen = () => dropNumbers(world, quiet(), CONFIG)
/**
 * With a player at the door of a room, who has the number of one in hand. The others lie
 * out of their reach.
 */
const holding = (number: string, door: string): GameState => {
  const state = fallen()
  const by = state.players[0].id
  const { x, y } = world.desk
  const numbers = {
    ...Object.fromEntries(
      ROOMS.map((room) => [numberIdOf(room), { kind: "floor", x, y } as const]),
    ),
    [numberIdOf(number)]: { kind: "carried", by } as const,
  }
  const players = [{ ...state.players[0], place: entranceOf(door) }]
  return { ...state, numbers, players }
}
/** What E does now, and then does. */
const press = (state: GameState) => ({
  tap: interactionsOf(world, state, state.players[0], CONFIG).tap,
  next: tick(world, state, { ann: PRESS }),
})

describe("the numbers of the guest rooms", () => {
  it("are on their doors until they fall, and then all lie in the hallway", () => {
    expect(ROOMS.every((room) => hasItsNumber(quiet(), room))).toBe(true)
    const state = fallen()
    expect(ROOMS.some((room) => hasItsNumber(state, room))).toBe(false)
    expect(ROOMS.map((room) => numberOn(state, room))).toEqual(
      ROOMS.map(() => null),
    )
    const lying = litterIn(world, state, HALLWAY)
    expect(lying.filter(({ kind }) => kind === "number")).toHaveLength(
      ROOMS.length,
    )
    for (const { x, y, width, height } of lying) {
      const middle = { x: x + width / 2, y: y + height / 2 }
      expect(isStuck(middle, world.rooms[HALLWAY], CONFIG)).toBe(false)
    }
    expect(stateOf(state, world)).toBe(state)
  })

  it("fall the same in the same game, and not each in front of its own door", () => {
    expect(fallen()).toEqual(fallen())
    const { numbers } = fallen()
    const nearest = (id: string) => {
      const lies = numbers[id]
      if (lies.kind !== "floor") throw new Error("It hangs")
      const far = (room: string) => Math.abs(entranceOf(room).x - lies.x)
      return ROOMS.toSorted((one, other) => far(one) - far(other))[0]
    }
    expect(ROOMS.every((room) => nearest(numberIdOf(room)) === room)).toBe(
      false,
    )
  })

  it("leave the random numbers of other days as they are", () => {
    expect(fallen().troubles).toEqual(quiet().troubles)
  })

  it("go in no basket, as nobody could say which of them to hang up", () => {
    const state = holding(ONE, OTHER)
    const by = { id: "ann", owns: ["basket" as const] }
    expect(canPickUp(fallen(), numberIdOf(ONE), by, CONFIG)).toBe(true)
    expect(canPickUp(state, numberIdOf(OTHER), by, CONFIG)).toBe(false)
  })

  it("are picked up, and hung on their doors for good", () => {
    const state = fallen()
    const lies = state.numbers[numberIdOf(ONE)]
    if (lies.kind !== "floor") throw new Error("It hangs")
    const players = [{ ...state.players[0], place: { x: lies.x, y: lies.y } }]
    const { tap, next } = press({ ...state, players })
    expect(tap).toEqual({ kind: "pickUp", id: numberIdOf(ONE) })
    expect(next.numbers[numberIdOf(ONE)].kind).toBe("carried")

    const hung = press(holding(ONE, ONE))
    expect(hung.tap).toMatchObject({ kind: "hangNumber", room: ONE })
    expect(hasItsNumber(hung.next, ONE)).toBe(true)
    expect(numberOn(hung.next, ONE)).toBe(ONE)
    expect(stateOf(hung.next, world)).toBe(hung.next)
    const opened = press(hung.next)
    expect(opened.tap).toMatchObject({ kind: "door", opens: true })
    expect(numberOn(opened.next, ONE)).toBe(ONE)
  })

  it("hang on a wrong door too, until somebody uses that", () => {
    const { next } = press(holding(ONE, OTHER))
    expect(numberOn(next, OTHER)).toBe(ONE)
    expect(numberOn(next, ONE)).toBeNull()
    expect(hasItsNumber(next, ONE)).toBe(false)
    expect(hasItsNumber(next, OTHER)).toBe(false)
    expect(stateOf(next, world)).toBe(next)
    const opened = press(next)
    expect(opened.tap).toMatchObject({ kind: "door", opens: true })
    expect(numberOn(opened.next, OTHER)).toBeNull()
    const lies = opened.next.numbers[numberIdOf(ONE)]
    expect(lies.kind).toBe("floor")
    expect(stateOf(opened.next, world)).toBe(opened.next)
  })

  it("take the place of a wrong one, which falls", () => {
    const wrong = press(holding(ONE, OTHER)).next
    const by = wrong.players[0].id
    const numbers = {
      ...wrong.numbers,
      [numberIdOf(OTHER)]: { kind: "carried", by } as const,
    }
    const { next } = press({ ...wrong, numbers })
    expect(numberOn(next, OTHER)).toBe(OTHER)
    expect(next.numbers[numberIdOf(ONE)].kind).toBe("floor")
  })

  it("aren't left in the hands of a player who is gone", () => {
    const state = holding(ONE, OTHER)
    const { numbers } = tick(world, state, {
      ann: { ...PRESS, interactPressed: false, away: "forGood" },
    })
    expect(numbers[numberIdOf(ONE)].kind).toBe("floor")
  })

  it("are all back as the next day begins, whatever became of them", () => {
    const wrong = press(holding(ONE, OTHER)).next
    const late = at(wrong, 2 * DAY + CONFIG.newDay - 0.01)
    const next = tick(world, late, {})
    expect(next.numbers).toEqual({})
    expect(next.wrongNumbers).toEqual({})
  })

  it("are kept by a save, and there is one of each", () => {
    const wrong = press(holding(ONE, OTHER)).next
    const read = readSave(writeSave(wrong), { world })
    if (!read.ok) throw new Error(read.problem)
    expect(read.state.numbers).toEqual(wrong.numbers)
    expect(read.state.wrongNumbers).toEqual(wrong.wrongNumbers)
    const lies = wrong.numbers[numberIdOf(ROOMS[2])]
    for (const bad of [
      { numbers: { ...wrong.numbers, [numberIdOf(ONE)]: lies } },
      { numbers: { "number-attic": lies } },
      { numbers: {}, wrongNumbers: { [ONE]: ONE } },
      { numbers: {}, wrongNumbers: { [ONE]: "lobby" } },
      { numbers: {}, wrongNumbers: { [ONE]: OTHER, [ROOMS[2]]: OTHER } },
    ])
      expect(stateOf({ ...wrong, ...bad }, world)).toBeNull()
  })

  it("go with their player as two change places", () => {
    const night = fridayNight(world, { players: ["ann", "bob"] })
    const numbers = {
      [numberIdOf(ONE)]: { kind: "carried", by: "bob" } as const,
    }
    const swapped = swapPlayers({ ...night, numbers })
    expect(swapped.numbers[numberIdOf(ONE)]).toMatchObject({ by: "ann" })
  })
})

describe("the key of a room whose number is off", () => {
  const keyOf = (state: GameState, room: string): GameState => ({
    ...state,
    keys: { ...state.keys, [room]: { kind: "player", id: "ann" } },
  })
  const doorShown = (state: GameState) =>
    whereItGoes(world, state, state.players[0], CONFIG).door
  const idOf = (room: string) => doorOf(world, room)!.id

  it("shows whoever has it which door it fits, with a number in hand or not", () => {
    expect(doorShown(holding(ONE, OTHER))).toBeNull()
    expect(doorShown(keyOf(holding(ONE, OTHER), ONE))).toBe(idOf(ONE))
    expect(doorShown(keyOf(fallen(), OTHER))).toBe(idOf(OTHER))
  })

  it("shows the way there from elsewhere", () => {
    const atDesk = keyOf(fallen(), ONE)
    const players = [{ ...atDesk.players[0], place: world.desk }]
    const [toHallway] = world.rooms[roomAt(world, world.desk)].doors.filter(
      ({ to }) => to.room === HALLWAY,
    )
    expect(doorShown({ ...atDesk, players })).toBe(toHallway.id)
  })

  it("shows nothing once that number hangs there", () => {
    expect(doorShown(keyOf(quiet(), ONE))).toBeNull()
  })
})

it("is hung on its own door by Sally, if one lies in a room that she does", () => {
  const { firstDay } = CONFIG.maid
  const start = withMess(emptyInn(firstDay, 9 * HOUR), [OTHER])
  const { x, y } = world.guestRooms[OTHER].interiorEntrance
  const lies = { kind: "floor", x, y } as const
  const far = { kind: "floor", ...world.desk } as const
  const numbers = {
    ...Object.fromEntries(ROOMS.map((room) => [numberIdOf(room), far])),
    [numberIdOf(ROOMS[2])]: lies,
  }
  // Drawn already, so that none are back before
  const troubles = { random: 0, day: 1000, due: [], seen: [] }
  const states = playUntil(
    { ...start, numbers, troubles },
    firstDay * DAY + 17 * HOUR,
  )
  expect(states.some(({ wrongNumbers }) => Object.keys(wrongNumbers)[0])).toBe(
    false,
  )
  expect(hasItsNumber(states.at(-1)!, ROOMS[2])).toBe(true)
  expect(hasItsNumber(states.at(-1)!, ONE)).toBe(false)
})
