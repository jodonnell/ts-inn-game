import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { floodIn } from "@/src/sim/flood"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { toiletIdOf } from "@/src/sim/jobs"
import { innWorld as inn } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { isStuck } from "@/src/sim/walking"
import { middleOf, type Place, type Rect } from "@/src/sim/world"
import { at, NOBODY_COMES } from "./saturday"
import { awakeSince, outOfBed } from "./tired"
import { HOLD, PRESS } from "./states"

/*
 * The flood of the first afternoon, once it is there: how the water goes down again.
 */

const { unitsPerTile, stepsPerSecond, toilet, firstDay } = CONFIG
const game = createGame(inn, { seed: 1, players: ["ann"] })
const lodger = game.guests.find(
  ({ room }) => room !== null && inn.guestRooms[room].bathroom,
)!
const ROOM = lodger.room!
const BATHROOM = inn.rooms[inn.guestRooms[ROOM].bathroom!]
const FLOOR = BATHROOM.floors[0]
/** Everywhere that one can stand in the bathroom, half a tile apart. */
const STANDS: readonly Place[] = Array.from(
  { length: Math.floor((2 * FLOOR.height) / unitsPerTile) },
  (_, down) =>
    Array.from(
      { length: Math.floor((2 * FLOOR.width) / unitsPerTile) },
      (_, along) => ({
        x: FLOOR.x + (along * unitsPerTile) / 2,
        y: FLOOR.y + (down * unitsPerTile) / 2,
      }),
    ),
)
  .flat()
  .filter((place) => !isStuck(place, BATHROOM, CONFIG))
const farFrom = (thing: Rect, place: Place) =>
  Math.hypot(middleOf(thing).x - place.x, middleOf(thing).y - place.y)
const TOILET = BATHROOM.furniture.find(({ kind }) => kind === "toilet")!
/** The nearest and the furthest from the toilet. */
const BY_FAR = STANDS.toSorted(
  (one, other) => farFrom(TOILET, one) - farFrom(TOILET, other),
)
const [NEAR, FAR] = [BY_FAR[0], BY_FAR.at(-1)!]

/** A moment after the toilet of that room has run over, with these players. */
const flooded = (...places: readonly Place[]): GameState => {
  const state = at(
    {
      ...{
        ...game,
        ...NOBODY_COMES,
        mud: [],
        phone: { ...game.phone, calls: [] },
      },
      players: places.map((place, i) => ({ id: `p${i}`, place })),
    },
    firstDay.pileUp + 1,
  )
  const guest: Guest = {
    ...{ ...outOfBed(lodger), ...awakeSince(CONFIG.startMinute) },
    ...{ checksOut: 1, plan: "stay", doing: "reading", busyUntil: 1e6 },
    place: inn.guestRooms[ROOM].guestDestination,
    wants: { what: "toilet", since: state.step },
    calledAt: 0,
  }
  return {
    ...{ ...state, guests: [guest] },
    keys: Object.fromEntries(
      Object.entries(state.keys).map(([room, holder]) => [
        room,
        room === ROOM ? holder : ("rack" as const),
      ]),
    ),
  }
}
const levelOf = (state: GameState) => floodIn(state, ROOM, CONFIG)
const play = (
  start: GameState,
  steps: number,
  input: PlayerInput = NO_INPUT,
  who = start.players.map(({ id }) => id),
) => {
  let state = start
  for (let i = 0; i < steps; i += 1)
    state = tick(inn, state, Object.fromEntries(who.map((id) => [id, input])))
  return state
}
/** Everybody holds, until it is dry: each state on the way. */
const drain = (start: GameState) => {
  const states = [play(start, 1, PRESS)]
  while (levelOf(states.at(-1)!) > 0) {
    if (states.length > 60 * stepsPerSecond) throw new Error("It never ends")
    states.push(play(states.at(-1)!, 1, HOLD))
  }
  return states
}
const holdOf = (state: GameState) =>
  interactionsOf(inn, state, state.players[0], CONFIG).hold

describe("a flooded bathroom", () => {
  it("is drained by one hold, from anywhere in it, and the toilet works again", () => {
    for (const place of STANDS)
      expect(holdOf(flooded(place)), JSON.stringify(place)).toMatchObject({
        id: toiletIdOf(ROOM),
      })
    for (const place of [NEAR, FAR]) {
      const states = drain(flooded(place))
      const levels = states.map(levelOf)
      expect(levels).toEqual(levels.toSorted((one, other) => other - one))
      const [guest] = states.at(-1)!.guests
      expect(guest.wants).toBeUndefined()
      expect(guest.says?.line).toBe("toiletWorks")
      // Nothing is left to do there.
      expect(holdOf(states.at(-1)!)?.type).not.toBe("toilet")
      expect(states.at(-1)!.mud).toEqual([])
    }
  })

  it("is worked on ahead of mud that is nearer", () => {
    const state = flooded(FAR)
    const mud = { ...FAR, ...CONFIG.mudPatch, x: FAR.x, y: FAR.y }
    const muddy = { ...state, mud: [{ ...mud, id: "mud-1-gus", work: 0 }] }
    expect(holdOf(muddy)?.type).toBe("toilet")
  })

  it("takes half as long with a proper plunger, and sinks as evenly", () => {
    const start = flooded(NEAR)
    /** How deep it is after each step in which it sinks. */
    const sinks = (state: GameState) =>
      drain(state)
        .map(levelOf)
        .filter((level) => level < 1)
    const usual = sinks(start)
    const levels = sinks({ ...start, innOwns: ["properPlunger"] })
    expect(levels).toHaveLength(toilet.floodSteps / 2)
    expect(levels).toEqual(usual.filter((_, i) => i % 2 === 1))
  })

  it("takes longer than any other toilet, but is no chore", () => {
    const seconds = drain(flooded(NEAR)).length / stepsPerSecond
    expect(seconds).toBeGreaterThan(toilet.workSteps / stepsPerSecond)
    expect(seconds).toBeLessThan(8)
  })

  it("stays as it is while nobody holds, and goes on from there", () => {
    const begun = play(play(flooded(NEAR), 1, PRESS), 40, HOLD)
    expect(levelOf(begun)).toBeLessThan(1)
    const later = play(begun, 10 * stepsPerSecond)
    expect(levelOf(later)).toBe(levelOf(begun))
    expect(drain(later).length).toBeLessThan(drain(flooded(NEAR)).length)
  })

  it("is drained by two in half the time", () => {
    const alone = drain(flooded(NEAR)).length
    expect(drain(flooded(NEAR, FAR)).length).toBeLessThan(alone * 0.6)
  })

  it("can't be drained from outside the bathroom", () => {
    const { interiorEntrance, hallwayEntrance } = inn.guestRooms[ROOM]
    for (const place of [interiorEntrance, hallwayEntrance])
      expect(holdOf(flooded(place))?.type).not.toBe("toilet")
  })

  it("is as deep after it was saved and loaded", () => {
    for (const steps of [0, 40, toilet.floodSteps - 10]) {
      const state = play(play(flooded(NEAR), 1, PRESS), steps, HOLD)
      expect(levelOf(state)).toBeGreaterThan(0)
      const read = readSave(writeSave(state))
      if (!read.ok) throw new Error("It can't be read")
      expect(levelOf(read.state)).toBe(levelOf(state))
    }
  })

  it("is only of that afternoon: other toilets are only blocked", () => {
    const state = flooded(NEAR)
    const early = state.playFrom! + stepsIn(60, CONFIG)
    const morrow = state.step + stepsIn(24 * 60, CONFIG)
    for (const since of [early, morrow]) {
      const guests = state.guests.map((guest) => ({
        ...guest,
        wants: { what: "toilet", since } as const,
      }))
      const blocked = { ...state, step: Math.max(state.step, since), guests }
      expect(levelOf(blocked)).toBe(0)
      expect(holdOf(blocked)?.workSteps).toBe(toilet.workSteps)
    }
  })
})
