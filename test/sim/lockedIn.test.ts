import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { lockIn } from "@/src/sim/lockedIn"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { stayOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { placeOf, roomAt, type Place } from "@/src/sim/world"
import { guestIn, morning, NEVER, ROOM, untilSo } from "./downstairs"
import { DAY, HOUR, minutesOf } from "./saturday"
import { PRESS } from "./states"

const { lockedIn: rules } = CONFIG
const BATHROOM = world.guestRooms[ROOM].bathroom!
const DOOR = world.rooms[ROOM].doors.find(({ to }) => to.room === BATHROOM)!
/** In front of that door, in the guest's room. */
const AT_DOOR = placeOf(
  world.rooms,
  world.rooms[BATHROOM].doors.find(({ to }) => to.room === ROOM)!.to,
)

/** A later morning, on which nothing else goes wrong. */
const quiet = (options: Parameters<typeof morning>[0] = {}): GameState => ({
  ...morning({ minutes: 2 * DAY + 10 * HOUR, ...options }),
  // As if both had been drawn for the day already
  arrivals: { day: 2, came: 0, due: [] },
  troubles: { random: 1, day: 2 },
})
const locked = (options: Parameters<typeof morning>[0] = {}) =>
  lockIn(world, quiet(options), CONFIG)

/** The state with Ann there. */
const withAnnAt = (state: GameState, place: Place): GameState => ({
  ...state,
  players: state.players.map((player) =>
    player.id === "ann" ? { ...player, place } : player,
  ),
})

const isFree = ({ lockedIn }: GameState) => lockedIn === null

describe("a guest who is locked in", () => {
  it("is in their bathroom, behind a door that nobody can open", () => {
    const start = withAnnAt(locked(), AT_DOOR)
    expect(start.lockedIn).toMatchObject({
      ...{ guest: guestIn(start).id, door: DOOR.id, since: start.step },
    })
    expect(roomAt(world, guestIn(start).place)).toBe(BATHROOM)
    const after = tick(world, start, { ann: PRESS }, NEVER)
    expect(after.doors[DOOR.id]).toBe(false)
    expect(guestIn(after).plan).toBe("stuck")
    expect(guestIn(after).place).toEqual(guestIn(start).place)
    // They still have their room, and will pay for it.
    expect(stayOf(guestIn(after))).not.toBeNull()
  })

  it("is one who is up in their room, alone and unseen, and not about to leave", () => {
    const nobody = (options: Parameters<typeof morning>[0]) =>
      expect(locked(options).lockedIn).toBeNull()
    nobody({ rooms: [] })
    nobody({ change: { checksOut: 2 } })
    nobody({ change: { plan: "out", place: world.wayOut! } })
    nobody({ players: { ann: world.guestRooms[ROOM].interiorEntrance } })
  })

  it("is out in the end, as the door gives way, and goes back to bed", () => {
    const states = untilSo(...([locked(), isFree, NEVER] as const))
    const free = states.at(-1)!
    const lasted = minutesOf(free) - minutesOf(states[0])
    expect(lasted).toBeCloseTo(rules.givesWayAfter, 0)
    expect(free.doors[DOOR.id]).toBe(true)
    const back = untilSo(
      free,
      (state) => guestIn(state).doing === "reading",
      NEVER,
    )
    expect(roomAt(world, guestIn(back.at(-1)!).place)).toBe(ROOM)
  })

  it("is kept by a save, and must be behind that door", () => {
    const start = locked()
    expect(stateOf(start, world)).toBe(start)
    expect(readSave(writeSave(start))).toEqual({ ok: true, state: start })
    const { lockedIn } = start
    for (const wrong of [
      { ...start, lockedIn: null },
      { ...start, lockedIn: { ...lockedIn!, guest: "nobody" } },
      { ...start, lockedIn: { ...lockedIn!, since: start.step + 1 } },
      { ...start, lockedIn: { ...lockedIn!, door: "no-door" } },
      { ...start, doors: { ...start.doors, [DOOR.id]: true } },
    ])
      expect(stateOf(wrong, world)).toBeNull()
  })
})
