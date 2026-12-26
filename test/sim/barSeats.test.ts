import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import { seatWith } from "@/src/sim/seats"
import { isStuck } from "@/src/sim/walking"
import { roomAt } from "@/src/sim/world"

/*
 * Where guests sit in the bar. These are kept apart from the seats of the lobby, which all
 * that goes on there draws from: a wedding, a séance, or who works on a laptop.
 */

const { barSeats = [] } = world
const bar = world.rooms[world.bar!]

describe("the seats of the bar", () => {
  it("are one for each stool, and two for each table", () => {
    const count = (kind: string) =>
      bar.furniture.filter((piece) => piece.kind === kind).length
    const seatsOf = (kind: string) =>
      barSeats.filter((seat) => seat.kind === kind)
    expect(seatsOf("stool")).toHaveLength(count("barstool"))
    expect(seatsOf("barchair")).toHaveLength(2 * count("bartable"))
    expect(seatsOf("stool").length).toBeGreaterThan(2)
  })

  it("can each be got to and sat on in the bar, at a place of its own", () => {
    for (const { down, beside } of barSeats) {
      expect(roomAt(world, down)).toBe(world.bar)
      expect(roomAt(world, beside)).toBe(world.bar)
      expect(isStuck(beside, bar, CONFIG)).toBe(false)
    }
    const places = new Set(barSeats.map(({ down }) => `${down.x} ${down.y}`))
    expect(places.size).toBe(barSeats.length)
  })

  it("are found by their ids as all others are, and aren't among those of the lobby", () => {
    for (const seat of barSeats) {
      expect(seatWith(world, seat.id)).toBe(seat)
      expect(world.seats).not.toContainEqual(seat)
    }
    const ids = [...world.seats, ...(world.spots ?? []), ...barSeats].map(
      ({ id }) => id,
    )
    expect(new Set(ids).size).toBe(ids.length)
  })

  it("face the counter, or each other across a table", () => {
    const facing = (kind: string) =>
      barSeats.filter((seat) => seat.kind === kind).map((seat) => seat.facing)
    expect(new Set(facing("stool"))).toEqual(new Set(["north"]))
    expect(facing("barchair").slice(0, 2)).toEqual(["east", "west"])
  })
})
