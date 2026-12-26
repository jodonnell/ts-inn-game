import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { wrongIn } from "@/src/sim/faults"
import { NO_INPUT } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { doorIdOf } from "@/src/sim/buildWorld"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { whereItGoes } from "@/src/sim/whereTo"
import { middleOf, roomAt } from "@/src/sim/world"
import { after, bucketAt, dripping, overBed, overFloor } from "./leakyDay"
import { PRESS } from "./states"

/*
 * What players do with the buckets while the roof leaks: see bucketTaps.ts.
 */

const { leaks: rules } = CONFIG
const HALLWAY = roomAt(world, world.guestRooms["room-1"].hallwayEntrance)
const LOBBY = roomAt(world, world.desk)
const spot = overFloor(HALLWAY)
/** Out in the street, a bit away from the front door. */
const OUTSIDE = world.smokingSpot!
const held = (water: number, by = "ann"): GameState["buckets"] => ({
  "bucket-1": { kind: "carried", by, water },
})
const tapOf = (state: GameState) =>
  interactionsOf(world, state, state.players[0], CONFIG).tap
/** Presses E, and lets go again. */
const press = (state: GameState, ...ids: string[]) =>
  after(
    after(state, 1, Object.fromEntries(ids.map((id) => [id, PRESS]))),
    1,
    Object.fromEntries(ids.map((id) => [id, NO_INPUT])),
  )

describe("a bucket", () => {
  const away = { x: spot.x + 3 * CONFIG.unitsPerTile, y: spot.y }

  it("is picked up and put down, with the water in it", () => {
    const stands = dripping([], {
      places: [away],
      buckets: { "bucket-1": bucketAt(away, 40) },
    })
    expect(tapOf(stands)).toEqual({ kind: "pickUp", id: "bucket-1" })
    const carried = press(stands, "ann")
    expect(carried.buckets).toEqual(held(40))
    expect(tapOf(carried)).toEqual({
      ...{ kind: "putDown", id: "bucket-1", thing: "bucket" },
    })
    expect(stateOf(carried, world)).toBe(carried)
    expect(press(carried, "ann").buckets).toEqual(stands.buckets)
  })

  it("takes both hands, which who has things in a basket is told", () => {
    const start = dripping([], {
      places: [away],
      buckets: { "bucket-1": bucketAt(away) },
    })
    const [thing] = Object.keys(start.litter)
    const [ann] = start.players
    const basket: GameState = {
      ...start,
      players: [{ ...ann, owns: ["basket"] }],
      litter: { ...start.litter, [thing]: { kind: "carried", by: ann.id } },
    }
    expect(stateOf(basket, world)).toBe(basket)
    expect(tapOf(basket)).toEqual({
      ...{ kind: "needsHands", of: { kind: "pickUp", id: "bucket-1" } },
    })
  })

  it("goes right under a leak near its player, and catches what drips", () => {
    const start = dripping([spot.id], {
      places: [{ x: spot.x + CONFIG.unitsPerTile, y: spot.y }],
      buckets: held(0),
    })
    expect(tapOf(start)).toEqual({
      ...{ kind: "setBucket", id: "bucket-1", leak: spot.id },
    })
    const state = press(start, "ann")
    const { kind, water, ...at } = bucketAt(spot)
    void water
    expect(state.buckets["bucket-1"]).toMatchObject({ kind, ...at })
    expect(state.buckets["bucket-1"].water).toBeGreaterThan(0)
  })

  it("goes on a bed that the roof leaks on, and comes off it again", () => {
    const over = overBed("room-2")
    const bed = world.rooms["room-2"].fixtures.find(
      ({ id }) => id === over.bed,
    )!
    const atFoot = {
      x: bed.x + bed.width / 2,
      y: bed.y + bed.height + CONFIG.playerHalfSize + 1,
    }
    const start = dripping([over.id], { places: [atFoot], buckets: held(0) })
    const there = press(start, "ann")
    expect(there.buckets["bucket-1"]).toMatchObject({ kind: "floor" })
    expect(stateOf(there, world)).toBe(there)
    expect(tapOf(there)).toEqual({ kind: "pickUp", id: "bucket-1" })
    // Nobody who looks at the room minds it.
    expect(wrongIn(world, there, "room-2")).toBeNull()
  })

  it("takes the place of a full one, which comes in hand", () => {
    const start = dripping([spot.id], {
      places: [spot],
      buckets: { ...held(0), "bucket-2": bucketAt(spot, rules.holds) },
    })
    const { buckets } = press(start, "ann")
    expect(buckets["bucket-1"].kind).toBe("floor")
    expect(buckets["bucket-2"]).toEqual({
      ...{ kind: "carried", by: "ann", water: rules.holds },
    })
  })

  it("isn't put under a leak once it is full, or where another one stands", () => {
    const full = dripping([spot.id], {
      places: [spot],
      buckets: held(rules.holds),
    })
    expect(tapOf(full)?.kind).toBe("putDown")
    const second = dripping([spot.id], {
      places: [spot],
      buckets: { ...held(0), "bucket-2": bucketAt(spot, 5) },
    })
    expect(tapOf(second)?.kind).toBe("putDown")
  })

  it("is emptied anywhere out in the street, and only there", () => {
    const start = dripping([], { places: [OUTSIDE], buckets: held(300) })
    expect(tapOf(start)).toEqual({ kind: "emptyBucket", id: "bucket-1" })
    const empty = press(start, "ann")
    expect(empty.buckets).toEqual(held(0))
    expect(tapOf(empty)?.kind).toBe("putDown")
  })

  it("still lets its player open a door", () => {
    const door = world.rooms[LOBBY].doors.find(({ to }) => to.room === HALLWAY)!
    const at = middleOf(door)
    const start = dripping([], { places: [at], buckets: held(300) })
    expect(tapOf(start)).toMatchObject({ kind: "door" })
  })

  it("goes to one of two who reach for it", () => {
    const start = dripping([], {
      places: [away, away],
      buckets: { "bucket-1": bucketAt(away) },
    })
    const { buckets } = press(start, "ann", "bob")
    expect(buckets["bucket-1"]).toMatchObject({ kind: "carried", by: "ann" })
  })

  it("is put down by who leaves for good", () => {
    const start = dripping([], { places: [away], buckets: held(12) })
    const left = after(start, 1, { ann: { ...NO_INPUT, away: "forGood" } })
    expect(left.buckets["bucket-1"]).toEqual(bucketAt(away, 12))
  })

  it("shows the way: to a leak while it has room, and out once it is full", () => {
    const towards = (room: string, other: string) =>
      doorIdOf(room, { to: { room: other, marker: "" } })
    const inLobby = (water: number) =>
      dripping([spot.id], { places: [world.desk], buckets: held(water) })
    const doorFor = (state: GameState) =>
      whereItGoes(world, state, state.players[0], CONFIG).door
    expect(doorFor(inLobby(0))).toBe(towards(LOBBY, HALLWAY))
    const street = roomAt(world, world.wayOut!)
    expect(doorFor(inLobby(rules.holds))).toBe(towards(LOBBY, street))
    const covered = inLobby(0)
    const buckets = { ...covered.buckets, "bucket-2": bucketAt(spot) }
    expect(doorFor({ ...covered, buckets })).toBeNull()
  })
})
