import { describe, expect, it } from "vitest"
import { weekdayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import { secondDay } from "@/src/sim/secondDay"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { emptyInn } from "./sallysDay"
import { ALL_REPAIRED, DAY, HOUR } from "./saturday"

/*
 * How long somebody stays is seen to as they move in, for a guest to check out every day.
 */

const ROOMS = Object.keys(world.guestRooms)
const FRIDAY = 0
const SATURDAY = 1
const SUNDAY = 2
const { fullFrom } = CONFIG.arrivals.leaving

const someone: Guest = {
  ...createGame(world, { seed: 1, players: ["ann"] }).guests.find(
    ({ plan }) => plan === "wait",
  )!,
  ...{ cameLater: true, waited: 0 },
}

/** Guests who have settled in, one in each of the first rooms, by when they leave. */
const settledIn = (leave: readonly number[]): readonly Guest[] =>
  leave.map((checksOut, i) => ({
    ...{ ...someone, id: `settled-${i}`, room: ROOMS[i], plan: "stay" },
    ...{ doing: "reading", cameOn: 0, checksOut },
    ...{ alarm: checksOut * DAY + 8 * HOUR },
    place: world.guestRooms[ROOMS[i]].guestDestination,
  }))

/** Somebody who likes the next room, on a day, with so many nights drawn for them. */
const movesIn = (
  day: number,
  nights: number,
  others: readonly number[],
  change: Partial<Guest> = {},
): Guest => {
  const empty = { ...emptyInn(day, 15 * HOUR), ...ALL_REPAIRED }
  const room = ROOMS[others.length]
  const checksOut = day + nights
  const guest: Guest = {
    ...{ ...someone, id: "new", plan: "inspect", room, cameOn: day },
    ...{ checksOut, alarm: checksOut * DAY + 8 * HOUR },
    ...{ place: world.guestRooms[room].guestDestination, ...change },
  }
  const guests = [...settledIn(others), guest]
  const start: GameState = {
    ...{ ...empty, guests },
    keys: {
      ...empty.keys,
      ...Object.fromEntries(
        guests.map((each) => [each.room, { kind: "guest", id: each.id }]),
      ),
    },
  }
  const after = tick(world, start, {}).guests.find(({ id }) => id === "new")!
  expect(after.plan).toBe("stay")
  return after
}
const leavesOn = (...of: Parameters<typeof movesIn>) => movesIn(...of).checksOut

it("is about the first Sunday", () => {
  expect(weekdayOf(SUNDAY)).toBe("sunday")
})

describe("somebody who moves in", () => {
  it("leaves the next day if nobody else would, and is up in time for it", () => {
    const { checksOut, alarm } = movesIn(4, 2, [6, 7])
    expect(checksOut).toBe(5)
    expect(alarm).toBe(5 * DAY + 8 * HOUR)
  })

  it("stays as long as they like if somebody does", () => {
    expect(leavesOn(4, 2, [5, 7])).toBe(6)
    expect(leavesOn(4, 1, [5, 7])).toBe(5)
  })

  it("goes on Sunday from Friday on, if nobody else does then", () => {
    for (const nights of [1, 2, 3])
      expect(leavesOn(FRIDAY, nights, [1, 3])).toBe(SUNDAY)
    expect(leavesOn(FRIDAY, 3, [1, 2])).toBe(3)
  })

  it("never stays for more nights than others for that", () => {
    const wednesday = 5
    expect(weekdayOf(wednesday)).toBe("wednesday")
    expect(leavesOn(wednesday, 1, [6, 6])).toBe(6)
  })

  it("is the second to go on Sunday once so many rooms are taken", () => {
    const others = Array.from({ length: fullFrom - 1 }, (_, i) =>
      i === 0 ? SUNDAY : SUNDAY + 1,
    )
    expect(leavesOn(SATURDAY, 2, others)).toBe(SUNDAY)
    expect(leavesOn(SATURDAY, 2, others.slice(1))).toBe(SUNDAY)
    expect(leavesOn(SATURDAY, 2, others.slice(0, -1))).toBe(SUNDAY + 1)
    // Only then, and on that day
    expect(
      leavesOn(
        SUNDAY,
        2,
        others.map((day) => day + 1),
      ),
    ).toBe(SUNDAY + 2)
  })

  it.each<[string, Partial<Guest>]>([
    ["who has a name", { named: "ida-1" as Guest["named"] }],
    ["who has booked", { booked: "thermos" as Guest["booked"] }],
    ["who has reserved a room", { reserves: ROOMS[0] }],
    ["who is to write about it", { reviews: true }],
    ["who has things to give away", { look: CONFIG.keepsakes.look }],
  ])("stays for as long as it takes: %s", (_, change) => {
    expect(leavesOn(SATURDAY, 2, [3, 3], change)).toBe(3)
  })
})

it("has one who slept there on the first night leave on Sunday", () => {
  const leaving = ({ guests }: GameState) =>
    guests.filter(({ wasHere, checksOut }) => wasHere && checksOut === SUNDAY)
  expect(leaving(createGame(world, { seed: 1, players: [] }))).toHaveLength(1)
  for (const seed of [1, 2, 3])
    expect(leaving(secondDay(world, { seed, players: ["ann"] }))).toHaveLength(
      1,
    )
})
