import { describe, expect, it } from "vitest"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import { type GameState, type Guest } from "@/src/sim/state"
import { stayOf } from "@/src/sim/stays"
import { middleOf, type Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { at, DAY, HOUR } from "./saturday"
import { asleepSince, awakeSince, outOfBed } from "./tired"
import { busyMorning } from "./busyMorning"

const { unitsPerTile: TILE } = CONFIG
const { seenTiles } = CONFIG.mouse
const ROOM = Object.keys(world.guestRooms).find(
  (room) => world.guestRooms[room].mouse,
)!
const OTHER = "room-1"
const game = busyMorning(world, { seed: 1, players: ["ann"] })
const FAR = middleOf(world.rooms["supply-closet"].floors[0])
const { hallwayEntrance: IN_HALLWAY } = world.guestRooms[OTHER]

const guestOf = (room: string, change: Partial<Guest> = {}): Guest => ({
  ...outOfBed(game.guests.find((guest) => guest.room === room)!),
  ...awakeSince(CONFIG.startMinute),
  ...{ doing: "reading", busyUntil: DAY },
  ...change,
})
/** One who comes along the hallway from an outing. */
const comesBy = (place = IN_HALLWAY, room = OTHER) => {
  const { doing: _, busyUntil: __, ...guest } = guestOf(room)
  void [_, __]
  return { ...guest, plan: "comeBack", place } as const
}
const withMouse = (place: Place, ...guests: Guest[]): GameState =>
  at(
    {
      ...{ ...game, mud: [], guests },
      litter: Object.fromEntries(
        Object.keys(game.litter).map((id) => [id, { kind: "putAway" }]),
      ),
      mice: { [ROOM]: { place, random: 1, sits: CONFIG.mouse.sits.to } },
      players: [{ id: "ann", place: FAR }],
    },
    10 * HOUR,
  )
const beside = ({ x, y }: Place, tiles: number) => ({ x: x - tiles * TILE, y })
const step = (state: GameState) => frozenTick(world, state)
const seenBy = (guest: Guest, mouse: Place) =>
  step(withMouse(mouse, guest)).guests[0]

describe("a guest who sees the mouse about in the inn", () => {
  it("shrieks and thinks less of the inn, once", () => {
    const start = withMouse(beside(IN_HALLWAY, 2), comesBy())
    const next = step(start)
    const [guest] = next.guests
    expect(guest.says).toEqual({ line: "sawMouse", since: next.step })
    expect(stayOf(guest)?.reasons).toContain("sawMouse")
    expect(stayOf(guest)!.stars - stayOf(start.guests[0])!.stars).toBe(
      CONFIG.stars.sawMouse,
    )
    const { says: _, ...calm } = guest
    void _
    const again = step({ ...next, guests: [calm] }).guests[0]
    expect(again.says).toBeUndefined()
    expect(stayOf(again)).toEqual(stayOf(guest))
  })

  it("has to be near it, and in the same room", () => {
    const far = beside(IN_HALLWAY, seenTiles + 1)
    expect(seenBy(comesBy(), far).sawMouse).toBeUndefined()
    const behindDoor = world.guestRooms[OTHER].interiorEntrance
    expect(seenBy(comesBy(), behindDoor).sawMouse).toBeUndefined()
  })

  it("minds it in their own room as well, but not asleep", () => {
    const { guestDestination } = world.guestRooms[OTHER]
    const reads = guestOf(OTHER, { place: guestDestination })
    expect(seenBy(reads, guestDestination).sawMouse).toBe(true)
    const sleeps = {
      ...{ ...reads, doing: "sleeping" as const },
      ...asleepSince(9 * HOUR),
    }
    expect(seenBy(sleeps, guestDestination).sawMouse).toBeUndefined()
  })

  it("is not the one whose room it was in, while they still scream about it", () => {
    const { hallwayEntrance } = world.guestRooms[ROOM]
    const screams = guestOf(ROOM, {
      ...{ doing: "panics", place: hallwayEntrance, mouseSteps: 1 },
    })
    expect(seenBy(screams, hallwayEntrance).sawMouse).toBeUndefined()
    // Later on it is a mouse like any other.
    const later = comesBy(hallwayEntrance, ROOM)
    expect(seenBy(later, hallwayEntrance).sawMouse).toBe(true)
  })

  it("minds it in silence while they say something else", () => {
    const says = { line: "asksForTowel", since: withMouse(FAR).step } as const
    const guest = seenBy({ ...comesBy(), says }, IN_HALLWAY)
    expect(guest).toMatchObject({ sawMouse: true, says })
  })

  it("is over it after a while", () => {
    let state = step(withMouse(IN_HALLWAY, comesBy()))
    const [{ id }] = state.guests
    for (let i = 0; i < stepsIn(20, CONFIG); i += 1) state = step(state)
    expect(state.guests.find((guest) => guest.id === id)?.says?.line).not.toBe(
      "sawMouse",
    )
  })
})
