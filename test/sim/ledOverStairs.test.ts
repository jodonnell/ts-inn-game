import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { wayToBed } from "@/src/sim/beds"
import { stepsIn } from "@/src/sim/clock"
import { NO_INPUT } from "@/src/shared/sim/input"
import { startSleepwalk, stepSleepwalk, strayOf } from "@/src/sim/sleepwalking"
import { farApart } from "@/src/sim/stairs"
import type { Bob, GameState, Guest, Toddler } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { middleOf, roomAt, type Place } from "@/src/sim/world"
import { DAY_OPENED } from "./grownInn"
import { at, DAY, HOUR } from "./saturday"
import { floor, stairsUpIn, tallInn, tallState, TILE } from "./tallInn"
import { staying } from "./withLuggage"

/* Who or what a player leads or pulls along comes with them over the stairs, both ways. */

const [{ stairs, lower, upper }] = stairsUpIn(tallInn)
const down = tallInn.rooms[upper].stairs!.find(({ leads }) => leads === "down")!
const middle = middleOf(stairs.steps).y
const foot = { x: stairs.steps.x + stairs.steps.width + TILE, y: middle }
const head = { x: down.steps.x - TILE, y: middleOf(down.steps).y }

const WAYS = [
  { goes: "up", from: foot, moveX: -1, to: upper },
  { goes: "down", from: head, moveX: 1, to: lower },
] as const
type Way = (typeof WAYS)[number]

type PlaceIn = (state: GameState) => Place | undefined

/**
 * Every state while the players walk over them, a little ahead of who follows, until both
 * have come to the other room.
 */
const walked = (
  { from, moveX, to }: Way,
  change: Partial<GameState>,
  placeIn: PlaceIn,
) => {
  const states: GameState[] = [
    { ...tallState, players: [{ id: "ann", place: from }], ...change },
  ]
  const most = (4 * stairs.steps.width) / CONFIG.brokenBed.dragSpeed
  for (let i = 0; i < most; i += 1) {
    const state = states.at(-1)!
    const place = placeIn(state)
    if (!place || roomAt(tallInn, place) === to) break
    const far = farApart(tallInn, state.players[0].place, place)
    const walks = { ...NO_INPUT, moveX: far < 2 * TILE ? moveX : 0 } as const
    states.push(tick(tallInn, state, { ann: walks, bob: walks }))
  }
  return states
}
/** Whether it was as near to the player as this in each of them, over the stairs too. */
const isNearIn = (
  states: readonly GameState[],
  placeOf: PlaceIn,
  tiles: number,
) =>
  states.every((state) => {
    const place = placeOf(state)
    const [{ place: hers }] = state.players
    return place && farApart(tallInn, hers, place) <= tiles * TILE
  })

describe.each(WAYS)("over the stairs, $goes", (way) => {
  const { from, to } = way

  it("a toddler goes by the hand", () => {
    const toddler: Toddler = {
      ...{ place: from, home: floor.guestRooms[0], does: "held", by: "ann" },
      ...{ random: 1, since: tallState.step, rests: 0, prints: 0, far: 0 },
    }
    const states = walked(way, { toddler }, (each) => each.toddler?.place)
    const end = states.at(-1)!
    expect(end.toddler).toMatchObject({ does: "held", by: "ann" })
    expect(roomAt(tallInn, end.toddler!.place)).toBe(to)
    const { letsGoTiles } = CONFIG.toddler
    expect(isNearIn(states, (each) => each.toddler?.place, letsGoTiles)).toBe(
      true,
    )
  })

  it("who walks in their sleep follows", () => {
    // With no alarm that wakes them
    const { alarm: _, ...sleeper } = staying()
    void _
    const guest = {
      ...sleeper,
      ...{ place: from, doing: { sleepwalks: "about", steps: 0 } as const },
    }
    const states = walked(
      ...([way, { guests: [guest] }] as const),
      (each) => strayOf(each)?.place,
    )
    expect(roomAt(tallInn, strayOf(states.at(-1)!)!.place)).toBe(to)
    const { followTiles } = CONFIG.sleepwalk
    expect(isNearIn(states, (each) => strayOf(each)?.place, followTiles)).toBe(
      true,
    )
  })

  it("Bob comes along to look for his wife", () => {
    const strayBob: Bob = {
      ...{ look: 1, wife: "jane", place: from, does: "follows", by: "ann" },
      ...{ since: tallState.step, tried: [] },
    }
    const states = walked(way, { strayBob }, (each) => each.strayBob?.place)
    const end = states.at(-1)!
    expect(end.strayBob).toMatchObject({ does: "follows", by: "ann" })
    expect(roomAt(tallInn, end.strayBob!.place)).toBe(to)
    const { letsGoTiles } = CONFIG.bob
    expect(isNearIn(states, (each) => each.strayBob?.place, letsGoTiles)).toBe(
      true,
    )
  })

  it.each([["ann"], ["ann", "bob"]])(
    "the spare bed is pulled along",
    (...by) => {
      const guest = staying()
      const brokenBed = {
        ...{ guest: guest.id, room: guest.room!, since: tallState.step },
        ...{ spare: from, heldBy: by },
      }
      const change = {
        guests: [guest],
        ...{ brokenBed, players: by.map((id) => ({ id, place: from })) },
      }
      const states = walked(way, change, (each) => each.brokenBed?.spare)
      const end = states.at(-1)!
      expect(end.brokenBed?.heldBy).toEqual(by)
      expect(roomAt(tallInn, end.brokenBed!.spare)).toBe(to)
      const tiles = CONFIG.brokenBed.grip / TILE + 1
      expect(isNearIn(states, (each) => each.brokenBed?.spare, tiles)).toBe(
        true,
      )
    },
  )
})

it("who walks in their sleep only goes to rooms off their own hallway", () => {
  const { guestRooms } = tallInn
  const asleep = (id: string, room: string): Guest => {
    const { guestDestination: place } = guestRooms[room]
    const { down } = wayToBed(tallInn, {}, room, place, CONFIG)!
    return { ...staying(id), room, place: down, doing: "sleeping" }
  }
  const [mine] = Object.keys(guestRooms)
  // Turned away from a room that is far off, they would go to and fro for ever.
  const guests = [asleep("mine", mine), asleep("theirs", floor.guestRooms[0])]
  const night = at(tallState, (DAY_OPENED + 1) * DAY + 2 * HOUR)
  const started = startSleepwalk(
    tallInn,
    { ...night, players: [], guests: guests.slice(0, 1) },
    CONFIG,
  )
  let state: GameState = { ...started, guests: [...started.guests, guests[1]] }
  const been = new Set<string>()
  for (let i = 0; i < stepsIn(2 * HOUR, CONFIG); i += 1) {
    been.add(roomAt(tallInn, state.guests[0].place))
    const { step } = state
    const next = stepSleepwalk(tallInn, state, state, CONFIG)
    state = { ...state, ...next, step: step + 1 }
  }
  const hallway = roomAt(tallInn, guestRooms[mine].hallwayEntrance)
  expect([...been].toSorted()).toEqual([hallway, mine].toSorted())
  expect(state.guests[0].doing).toBe("sleeping")
})
