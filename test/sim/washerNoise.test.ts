import { describe, expect, it } from "vitest"
import { isAsleep, isUpset } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { CONFIG, type Config } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { stayOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { middleOf, roomAt } from "@/src/sim/world"
import { at, DAY, fridayNight, HOUR, NOBODY_COMES } from "./saturday"
import { asleepSince, awakeSince, outOfBed } from "./tired"

const NOW = DAY + 7 * HOUR
const ROOM = "room-1"
const { hallwayEntrance: BY_DOOR } = world.guestRooms[ROOM]
const inLobby = middleOf(world.rooms[roomAt(world, world.desk)].floors[0])
const night = fridayNight(world, { players: ["p1"] })
const sleeper: Guest = {
  ...outOfBed(night.guests.find(({ room }) => room === ROOM)!),
  ...asleepSince(NOW - HOUR),
}
const wakesBy = (wakes: number): Config => ({
  ...CONFIG,
  washer: { ...CONFIG.washer, wakes },
})

/** The step after the washer has got to the door of a room, with this guest about. */
const banging = (
  guest: Guest,
  wakes: number,
  innOwns: GameState["innOwns"] = [],
): Guest => {
  const calm = at(night, NOW)
  const start: GameState = {
    ...{ ...calm, ...NOBODY_COMES, guests: [guest], innOwns },
    players: [{ id: "p1", place: inLobby }],
    keys: Object.fromEntries(
      Object.entries(calm.keys).map(([room, holder]) => [
        room,
        room === guest.room ? holder : "rack",
      ]),
    ),
    walker: {
      ...{ place: BY_DOOR, random: 1, began: calm.step - 100 },
      ...{ does: "bangs", since: calm.step, door: ROOM },
    },
  }
  const next = tick(world, start, {}, wakesBy(wakes))
  expect(next.walker?.does).toBe("bangs")
  expect(stateOf(next, world)).toBe(next)
  return next.guests[0]
}

describe("the washer that bangs at a door", () => {
  it("wakes who sleeps behind it, by chance, which costs a star once", () => {
    const woken = banging(sleeper, 100)
    expect(isUpset(woken.doing)).toBe(true)
    expect(woken.says?.line).toBe("washerWakes")
    const { stars, reasons } = stayOf(woken)!
    expect(reasons).toContain("washerBanged")
    expect(stars).toBe(stayOf(sleeper)!.stars + CONFIG.stars.washerBanged)
    // No noise of a player
    expect(woken.woken).toBe(sleeper.woken)
    expect(isAsleep(banging(sleeper, 0))).toBe(true)
    const again = banging({ ...sleeper, washerBanged: true }, 100)
    expect(stayOf(again)!.stars).toBe(stars)
  })

  it("wakes them more seldom with earplugs in", () => {
    // Which of the two it is goes by the random numbers of the washer.
    const wakes = Array.from({ length: 100 }, (_, i) => i + 1)
    const first = (innOwns: GameState["innOwns"]) =>
      wakes.find((each) => !isAsleep(banging(sleeper, each, innOwns)))
    expect(first([])).toBeLessThan(first(["earplugs"]) ?? Infinity)
  })

  it("has who is up there ask it in, and thinks nothing of it", () => {
    const { abed: _, ...rest } = sleeper
    void _
    const reads: Guest = {
      ...{ ...rest, ...awakeSince(NOW - HOUR), doing: "reading" },
      ...{ busyUntil: NOW + DAY, decided: 1 },
    }
    const guest = banging(reads, 100)
    expect(guest.says?.line).toBe("washerKnocks")
    expect(guest.doing).toBe("reading")
    expect(guest.washerBanged).toBeUndefined()
  })

  it("has who passes it in the hallway tell what to do", () => {
    const { abed: _, doing: __, ...rest } = sleeper
    void [_, __]
    const comes: Guest = {
      ...{ ...rest, ...awakeSince(NOW - HOUR), plan: "comeBack" },
      place: BY_DOOR,
    }
    expect(banging(comes, 100).says?.line).toBe("washerPasses")
  })

  it("is not heard in other rooms", () => {
    const other = "room-3"
    const guest = night.guests.find(({ room }) => room === other)!
    const sleeps = { ...outOfBed(guest), ...asleepSince(NOW - HOUR) }
    expect(isAsleep(banging(sleeps, 100))).toBe(true)
  })
})
