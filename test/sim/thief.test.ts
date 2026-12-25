import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { lootInHand, lootOf, spotFor, type Loot } from "@/src/sim/loot"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { isStuckIn } from "@/src/sim/walking"
import { roomAt } from "@/src/sim/world"
import { guestIn, morning, NEVER, ROOM, untilSo } from "./downstairs"
import { HOUR } from "./saturday"
import { withGuest } from "./states"

/*
 * A guest who takes things of the inn to their room: see thief.ts.
 */

const NOTHING = { towel: 0, sheets: 0, mug: 0 }
const NOON = 12 * HOUR
/** Two guests are in, one of whom is about to go and take something. */
const start = (took: Readonly<Record<Loot, number>> = NOTHING): GameState => {
  const state = morning({
    ...{ rooms: [ROOM, "room-3"], minutes: NOON },
    change: { busyUntil: NOON + 5 * HOUR },
  })
  const thief = { took, nextAt: NOON }
  return withGuest(state, guestIn(state).id, { thief })
}
const isHome = (state: GameState) => {
  const { plan, thief } = guestIn(state)
  return plan === "stay" && lootOf({ thief }).towel > 0 && !thief?.carries
}

describe("a guest who takes things", () => {
  const trip = untilSo(start(), isHome, NEVER, 2 * HOUR)

  it("walks to the supply closet, and carries a towel home for all to see", () => {
    const carries = trip.filter((state) => lootInHand(guestIn(state)))
    expect(carries.length).toBeGreaterThan(CONFIG.stepsPerSecond)
    expect(lootInHand(guestIn(carries[0]))).toBe("towel")
    const closet = roomAt(world, guestIn(carries[0]).place)
    expect(world.rooms[closet].furniture.map(({ kind }) => kind)).toContain(
      "towels",
    )
    const rooms = carries.map((state) => roomAt(world, guestIn(state).place))
    expect(new Set(rooms)).toEqual(new Set([closet, "hallway", ROOM]))
    expect(lootInHand(guestIn(trip.at(-1)!))).toBeUndefined()
  })

  it("leaves one less on the shelf, and the other guest alone", () => {
    const [before, after] = [trip[0], trip.at(-1)!]
    expect(after.laundry.towels).toBe(before.laundry.towels - 1)
    expect(guestIn(after).thief!.took).toEqual({ ...NOTHING, towel: 1 })
    expect(guestIn(after, "room-3").thief).toBeUndefined()
  })

  it("goes again after a while, but not at once", () => {
    const { nextAt } = guestIn(trip.at(-1)!).thief!
    expect(nextAt).toBeGreaterThan(NOON + CONFIG.troubles.thief.every.from)
  })

  it("is what the state may hold at each step", () => {
    const bad = trip.findIndex((state) => stateOf(state, world) === null)
    expect(bad).toBe(-1)
  })

  it.each(["towel", "sheets", "mug"] as const)(
    "can stand where a %s is to be had",
    (loot) => {
      const spot = spotFor(world, loot, CONFIG)!
      expect(isStuckIn(world, start().doors, spot, CONFIG)).toBe(false)
    },
  )

  it("leaves the last of the shelf, so that the inn can go on", () => {
    const state = start()
    const laundry = { ...state.laundry, towels: 1, sheets: 1 }
    const mug = untilSo(
      { ...state, laundry },
      (each) => lootInHand(guestIn(each)) !== undefined,
      ...([NEVER, 2 * HOUR] as const),
    ).at(-1)!
    expect(lootInHand(guestIn(mug))).toBe("mug")
    expect(mug.laundry).toEqual(laundry)
  })
})
