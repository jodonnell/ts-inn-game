import { describe, expect, it } from "vitest"
import { childrenAt, hallwayFlungAt, passesAt } from "@/src/sim/children"
import { CONFIG } from "@/src/sim/config"
import type { Guest } from "@/src/sim/state"
import { isInDoorway } from "@/src/sim/doors"
import { watchedAt } from "@/src/sim/lookingOut"
import { asSeen, isAghast } from "@/src/sim/uproar"
import { findRoom, type Place } from "@/src/sim/world"
import { SERVED, startOf } from "../ending"
import { quietInn as inn } from "../quietInn"
import { BEHIND_DESK, BY_GUEST, gameWith, IN_LOBBY } from "../ui/inn"
import { fridayNight } from "./saturday"
import { lineSteps } from "@/src/sim/speech"

const START = startOf("children")
const LONG = CONFIG.ending.steps.children
const [sleeper] = fridayNight(inn).guests
const { doing: _, ...up } = sleeper
void _
const guestAt = (
  id: string,
  place: Place,
  more: Partial<Guest> = {},
): Guest => ({
  ...{ ...up, id, plan: "stay", place, room: "room-3" },
  ...more,
})
const WAITS = guestAt("waits", BY_GUEST, { plan: "wait", room: null })
const WALKS = guestAt("walks", IN_LOBBY, { plan: "comeBack" })
const PASSES = guestAt("passes", inn.guestRooms["room-4"].hallwayEntrance, {
  plan: "goOut",
})
const stateAt = (i: number, guests: readonly Guest[]) =>
  gameWith(
    { ann: { place: BEHIND_DESK } },
    { ...SERVED, step: START + i, guests },
  )
/** What is seen of each step of the children's part, with these guests. */
const seenWith = (guests: readonly Guest[]) =>
  Array.from({ length: LONG }, (_, i) =>
    asSeen(inn, stateAt(i, guests), CONFIG),
  )
const LAST = LONG - 1

it("has those seen as well whom a larger game knows of", () => {
  const state = { ...stateAt(0, [WAITS]), step: startOf("quiet") }
  const { guests } = asSeen(inn, state, CONFIG, (_, seen) => ({
    ...seen,
    guests: [...seen.guests, WALKS],
  }))
  expect(guests.map(({ id }) => id)).toEqual(["waits", "walks"])
})

describe("people as the children come", () => {
  it("are seen as they are at any other time", () => {
    for (const part of ["quiet", "black"] as const) {
      const state = { ...stateAt(0, [WAITS]), step: startOf(part) }
      expect(asSeen(inn, state, CONFIG)).toBe(state)
      expect(isAghast(inn, state, { kind: "guest", id: "waits" }, CONFIG)).toBe(
        false,
      )
    }
  })

  it("are all aghast in the lobby and in the hallway, and players too", () => {
    const guests = [WAITS, WALKS, PASSES]
    const seen = seenWith(guests)
    const isSo = (i: number, id: string, kind: "guest" | "player" = "guest") =>
      isAghast(inn, seen[i], { kind, id }, CONFIG)
    for (const { id } of guests) {
      expect(isSo(0, id)).toBe(false)
      expect(isSo(LAST, id)).toBe(true)
    }
    expect(isSo(LAST, "ann", "player")).toBe(true)
    // In the hallway they can't know until the door to it flies open.
    const flung = Math.floor(
      hallwayFlungAt(inn, CONFIG) * CONFIG.stepsPerSecond,
    )
    expect(isSo(flung - 1, "waits")).toBe(true)
    expect(isSo(flung - 1, "passes")).toBe(false)
  })

  it("back against something, in their room and through nothing, and stay there", () => {
    const seen = seenWith([WALKS, PASSES])
    for (const which of [0, 1]) {
      const places = seen.map(({ guests }) => guests[which].place)
      const last = places[LAST]
      expect(last).not.toEqual(places[0])
      expect(places[LAST - CONFIG.stepsPerSecond]).toEqual(last)
      expect(findRoom(inn, last)).toBe(findRoom(inn, places[0]))
      const { walls, furniture, fixtures } = inn.rooms[findRoom(inn, last)!]
      const touching = [...walls, ...furniture, ...fixtures].filter(
        ({ x, y, width, height }) => {
          const right = Math.max(x - last.x, last.x - x - width, 0)
          const down = Math.max(y - last.y, last.y - y - height, 0)
          return Math.hypot(right, down) < CONFIG.unitsPerTile
        },
      )
      expect(touching.length).toBeGreaterThan(0)
    }
    // The state itself is as it was.
    expect(WALKS.place).toEqual(IN_LOBBY)
  })

  it("have the children go round them where they stand", () => {
    for (const state of seenWith([WAITS, WALKS, PASSES])) {
      const people = [...state.guests, ...state.players]
      for (const child of childrenAt(inn, state, 0, CONFIG))
        for (const { place } of people) {
          const far = Math.hypot(
            place.x - child.place.x,
            place.y - child.place.y,
          )
          expect(far / CONFIG.unitsPerTile).toBeGreaterThan(0.4)
        }
    }
  })

  it("shout now and then, and not what they said before", () => {
    const says = { line: "goodMorning", since: 0 } as unknown as Guest["says"]
    const others = ["third", "fourth"].map((id) => ({ ...WALKS, id }))
    const seen = seenWith([{ ...WAITS, says }, WALKS, ...others])
    expect(seen[0].guests[0].says).toBeUndefined()
    const linesOf = (which: number) =>
      new Set(seen.flatMap(({ guests }) => guests[which].says?.line ?? []))
    expect(linesOf(0).size).toBeGreaterThan(1)
    expect(linesOf(1).size).toBeGreaterThan(1)
    // They aren't in chorus.
    for (const { guests } of seen) {
      const lines = guests.flatMap(({ says: now }) => now?.line ?? [])
      expect(new Set(lines).size).toBe(lines.length)
    }
    for (const { step, guests } of seen)
      for (const guest of guests)
        if (guest.says) expect(guest.says.since).toBeLessThanOrEqual(step)
  })

  it("look out of their rooms as the children come past, and shut the door again", () => {
    const bed = inn.rooms["room-3"].fixtures[0]
    const inBed = guestAt("reads", bed, { doing: "reading" })
    const seen = seenWith([inBed])
    const door = inn.rooms["room-3"].doors.find(
      ({ to }) => to.room === "hallway",
    )!
    const open = seen.flatMap(({ doors }, i) => (doors[door.id] ? [i] : []))
    expect(open.length).toBeGreaterThan(0)
    expect(open.length).toBeLessThan(LONG / 3)
    const passes =
      passesAt(inn, inn.guestRooms["room-3"].hallwayEntrance, CONFIG) *
      CONFIG.stepsPerSecond
    expect(open[0]).toBeLessThan(passes)
    expect(open.at(-1)).toBeGreaterThan(passes)
    for (const i of open) {
      const [guest] = seen[i].guests
      expect(guest.place).toEqual(inn.guestRooms["room-3"].interiorEntrance)
      expect(guest.doing).toBeUndefined()
      const who = { kind: "guest", id: "reads" } as const
      expect(isAghast(inn, seen[i], who, CONFIG)).toBe(true)
      expect(isInDoorway(door, seen[i], CONFIG)).toBe(false)
    }
    expect(open.some((i) => seen[i].guests[0].says)).toBe(true)
    expect(seen[0].guests[0].place).toEqual(inBed.place)
    expect(seen[LAST].guests[0].place).toEqual(inBed.place)
  })

  it("each say something else as they look out, the first of them that it is none of theirs", () => {
    const rooms = ["room-4", "room-3", "room-2"]
    const guests = rooms.map((room) =>
      guestAt(room, inn.guestRooms[room].guestDestination, { room }),
    )
    const said = seenWith(guests).flatMap((state) =>
      state.guests.flatMap(({ says }) => says?.line ?? []),
    )
    expect([...new Set(said)]).toEqual([
      "looksOut",
      "looksOutToo",
      "looksOutLast",
    ])
  })

  it("look out one after another, and the picture stops at each for as long as it takes to read", () => {
    const { stepsPerSecond, unitsPerTile } = CONFIG
    const rooms = ["room-2", "room-3", "room-4", "room-5"]
    const seen = seenWith(
      rooms.map((room) =>
        guestAt(room, inn.guestRooms[room].guestDestination, { room }),
      ),
    )
    const looks = rooms
      .map((room, which) => {
        const shown = seen.filter(({ guests }) => guests[which].says)
        return { room, shown }
      })
      .filter(({ shown }) => shown.length > 0)
    expect(looks).toHaveLength(3)
    looks.forEach(({ room, shown }, i) => {
      const { line } = shown[0].guests[rooms.indexOf(room)].says!
      // A whole second on top of what it takes to say it
      expect(shown.length).toBeGreaterThanOrEqual(
        lineSteps(line, CONFIG) + stepsPerSecond,
      )
      // Never two at once
      const before = looks[i - 1]?.shown.at(-1)!.step ?? 0
      expect(shown[0].step).toBeGreaterThan(before)
      for (const isCalm of [false, true]) {
        const door = inn.guestRooms[room].hallwayEntrance
        const still = shown.filter((state) => {
          const { x } = watchedAt(inn, state, 0, isCalm, CONFIG)!
          return Math.abs(x - door.x) < unitsPerTile
        })
        expect(still.length).toBeGreaterThan(0.6 * shown.length)
      }
    })
    // And there is a moment left after the last of them.
    const over = seen[LAST].step - looks.at(-1)!.shown.at(-1)!.step
    expect(over).toBeGreaterThan(stepsPerSecond / 2)
  })

  it("stay in their seats, and those who are out are nowhere", () => {
    const [seat] = inn.seats
    const sits = guestAt("sits", seat.down, {
      ...{ plan: "sit", doing: "sitting", seat: seat.id },
    })
    const last = seenWith([sits])[LAST]
    expect(last.guests[0].place).toEqual(seat.down)
    expect(isAghast(inn, last, { kind: "guest", id: "sits" }, CONFIG)).toBe(
      true,
    )
    const out = guestAt("out", inn.wayOut!, { plan: "out" })
    expect(seenWith([out])[LAST].guests).toEqual([out])
  })
})
