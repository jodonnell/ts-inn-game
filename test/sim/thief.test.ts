import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { lootInHand, lootOf, spotFor, type Loot } from "@/src/sim/loot"
import { EXCUSES } from "@/src/sim/passingBy"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { moneyOf } from "@/src/sim/money"
import { tick } from "@/src/sim/tick"
import { isStuckIn } from "@/src/sim/walking"
import { placeOf, roomAt } from "@/src/sim/world"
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

describe("a thief whom nobody has caught", () => {
  const took = { towel: 2, sheets: 1, mug: 1 }
  const { price } = CONFIG.troubles.thief
  const worth = 2 * price.towel + price.sheets + price.mug
  /** In the state after which they are gone. */
  const goneWith = (money: number) => {
    const state = start(took)
    const leaves = withGuest(state, guestIn(state).id, {
      ...{ plan: "leave", doing: undefined, place: world.wayOut! },
    })
    const paid = {
      ...{ guest: "gus", room: "room-2", amount: money, fullPrice: money },
      ...{ stars: 4, reasons: [], paidAt: 1 },
    }
    const before: GameState = { ...leaves, payments: [paid] }
    return { before, after: tick(world, before, {}, NEVER) }
  }

  it("leaves with all of it, which the inn has to buy anew", () => {
    const { before, after } = goneWith(500)
    expect(guestIn(before)).toBeDefined()
    expect(guestIn(after)).toBeUndefined()
    expect(moneyOf(before) - moneyOf(after)).toBe(worth)
    // So that there is enough to go on with.
    expect(after.laundry.towels).toBe(before.laundry.towels + took.towel)
    expect(after.laundry.sheets).toBe(before.laundry.sheets + took.sheets)
  })

  it("never costs more than the inn has", () => {
    expect(moneyOf(goneWith(worth - 1).after)).toBe(0)
  })

  it("says goodbye like nobody else as they check out", () => {
    const state = start(took)
    const { id } = guestIn(state)
    const talk = { guest: id, line: "checksOut", since: 0 } as const
    const pays = withGuest(state, id, {
      ...{ plan: "checkOut", doing: undefined, place: world.desk },
    })
    const [ann, ...others] = pays.players
    const players = [{ ...ann, place: world.desk, talk }, ...others]
    const lineAfter = (from: GameState) =>
      tick(world, from, {}, NEVER).players[0].talk?.line
    expect(lineAfter({ ...pays, players })).toBe("goodbyeWithLoot")
    const honest = withGuest(pays, id, { thief: undefined })
    expect(lineAfter({ ...honest, players })).not.toBe("goodbyeWithLoot")
  })
})

describe("a thief who passes by a player", () => {
  it("has an excuse for what they carry, and else speaks like others", () => {
    // In front of the supply closet
    const closet = Object.values(world.rooms).find(({ furniture }) =>
      furniture.some(({ kind }) => kind === "towels"),
    )!
    const place = placeOf(world.rooms, closet.doors[0].to)
    const beside = (state: GameState): GameState => ({
      ...state,
      players: state.players.map((player) => ({ ...player, place })),
    })
    const trip = untilSo(beside(start()), isHome, NEVER, 2 * HOUR)
    const said = trip.flatMap((state) => {
      const { says, thief } = guestIn(state)
      return says ? [{ line: says.line, carries: thief!.carries }] : []
    })
    const loaded = said.filter(({ carries }) => carries)
    expect(loaded.length).toBeGreaterThan(0)
    for (const { line } of loaded) expect(EXCUSES).toContain(line)
    for (const { line } of said.filter(({ carries }) => !carries))
      expect(EXCUSES).not.toContain(line)
  })
})
