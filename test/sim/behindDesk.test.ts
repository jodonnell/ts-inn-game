import { describe, expect, it } from "vitest"
import { newcomer } from "@/src/sim/arrivals"
import { CONFIG } from "@/src/sim/config"
import { deskOf } from "@/src/sim/eggs"
import { interactionsOf } from "@/src/sim/interaction"
import { litterIn, thingOf } from "@/src/sim/litter"
import { plannedIn } from "@/src/sim/morningPlan"
import { isNear } from "@/src/sim/reach"
import { innWorld } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { middleOf, type Place } from "@/src/sim/world"
import { isStuck } from "@/src/sim/walking"
import { quietInn as world } from "../quietInn"
import { reservedDay } from "./reservedDay"
import { playerOf, PRESS } from "./states"

/*
 * What E does with what lies on the floor behind the desk.
 */

const { room: LOBBY, behind, front } = world.counter!
const { unitsPerTile, guestSize } = CONFIG

/** The pillow that the children leave there, and where: see morningPlan.ts. */
const PILLOW = plannedIn(innWorld, CONFIG)!.mess.things.find(({ at }) =>
  isNear(at, behind, unitsPerTile / 2),
)!
/** It with its middle there. */
const lyingAt = (id: string, { x, y }: Place) => {
  const { width, height } = thingOf(world, id).thing
  return {
    [id]: {
      kind: "floor",
      ...{ x: x - Math.floor(width / 2), y: y - Math.floor(height / 2) },
    },
  } as const
}

/** The desk with nobody there but Ann, the pillow behind it, and this besides. */
const deskWith = (change: Partial<GameState> = {}): GameState => {
  const { reservation: _, ...troubles } = reservedDay().troubles
  void _
  const day = { ...reservedDay(), troubles }
  return {
    ...day,
    litter: { ...day.litter, ...lyingAt(PILLOW.id, PILLOW.at) },
    ...change,
  }
}
const [thing] = litterIn(world, deskWith(), LOBBY, CONFIG).filter(
  ({ id }) => id === PILLOW.id,
)
const tapAt = (state: GameState, place: Place) => {
  const ann = { ...playerOf(state), place }
  return interactionsOf(world, { ...state, players: [ann] }, ann, CONFIG).tap
}
const PICKS = { kind: "pickUp", id: PILLOW.id }

/** All over the floor behind the desk where a player can stand, a quarter of a tile apart. */
const SPOTS = Array.from({ length: 40 }, (_, i) =>
  Array.from({ length: 12 }, (_, j): Place => ({
    x: behind.x + (i * unitsPerTile) / 4,
    y: behind.y + (j * unitsPerTile) / 4,
  })),
)
  .flat()
  .filter(
    ({ x, y }) =>
      x <= behind.x + behind.width &&
      y <= behind.y + behind.height &&
      !isStuck({ x, y }, world.rooms[LOBBY], CONFIG),
  )

describe("what lies behind the desk", () => {
  it("is picked up from wherever it is in reach, while nobody waits there", () => {
    const near = SPOTS.filter((spot) => isNear(spot, thing, CONFIG.reach))
    expect(near.length).toBeGreaterThan(3)
    for (const spot of near) expect(tapAt(deskWith(), spot)).toEqual(PICKS)
    const state = deskWith()
    const there = {
      ...state,
      players: [{ ...playerOf(state), place: PILLOW.at }],
    }
    const next = tick(world, there, { ann: PRESS })
    expect(next.litter[PILLOW.id]).toEqual({ kind: "carried", by: "ann" })
  })

  /** Somebody who waits for a room, across from there or so many tiles aside. */
  const waiting = (aside = 0): Guest => ({
    ...newcomer(world.wayOut!, deskWith(), CONFIG).guest,
    ...{ id: "gus", plan: "wait" },
    place: { x: PILLOW.at.x + aside * unitsPerTile, y: world.desk.y },
  })
  const TALK = { kind: "talk", guest: "gus" }
  /** As near to it as one can stand without being right before this guest. */
  const byIt = (guest: Guest) =>
    SPOTS.filter(
      (spot) =>
        isNear(spot, thing, 0) &&
        Math.abs(spot.x - guest.place.x) > guestSize / 4,
    )

  it("is left alone for who waits, but by who stands right at it", () => {
    for (const aside of [-2, -1, 1, 2]) {
      const guest = waiting(aside)
      const state = deskWith({ guests: [guest] })
      const at = byIt(guest)
      expect(at.length).toBeGreaterThan(0)
      for (const spot of at) expect(tapAt(state, spot)).toEqual(PICKS)
      const off = SPOTS.filter((spot) => !isNear(spot, thing, unitsPerTile / 2))
      for (const spot of off) expect(tapAt(state, spot)).toEqual(TALK)
      const before = SPOTS.filter(({ x }) => x === guest.place.x)
      for (const spot of before) expect(tapAt(state, spot)).toEqual(TALK)
    }
    // They are meant even where it lies right before them.
    const guest = waiting()
    const right = { x: guest.place.x, y: middleOf(behind).y }
    const litter = lyingAt(PILLOW.id, right)
    const state = deskWith({
      guests: [guest],
      litter: { ...deskWith().litter, ...litter },
    })
    expect(tapAt(state, right)).toEqual(TALK)
  })

  it("is left alone with a key in hand for them, or while talking to them", () => {
    const guest = waiting(1)
    const [spot] = byIt(guest)
    const state = deskWith({ guests: [guest] })
    const [room] = Object.keys(state.keys)
    const keys = {
      ...state.keys,
      [room]: { kind: "player", id: "ann" },
    } as const
    expect(tapAt({ ...state, keys }, spot)).toEqual(TALK)
    const talk = { guest: "gus", line: "needsRoom", since: 0 } as const
    const players = [{ ...playerOf(state), talk }]
    expect(tapAt({ ...state, players }, spot)).toBeNull()
  })

  it("isn't picked up in passing while another player serves them", () => {
    const guest = waiting(1)
    const talk = { guest: "gus", line: "needsRoom", since: 0 } as const
    const bob = { id: "bob", place: world.desk, talk }
    const state = deskWith({ guests: [guest] })
    const tapOf = (place: Place) => {
      const ann = { ...playerOf(state), place }
      const both = { ...state, players: [ann, bob] }
      return interactionsOf(world, both, ann, CONFIG).tap
    }
    expect(tapOf(byIt(guest)[0])).toEqual(PICKS)
    const [near] = SPOTS.filter(
      (spot) =>
        isNear(spot, thing, CONFIG.reach) &&
        !isNear(spot, thing, unitsPerTile / 2),
    )
    expect(tapOf(near)).toBeNull()
  })

  it("is anything that comes to lie there, but not on the desk or before it", () => {
    const { litter } = reservedDay()
    const others = Object.keys(litter).filter((id) => id !== PILLOW.id)
    const at = { x: middleOf(behind).x, y: middleOf(behind).y }
    for (const id of others)
      expect(
        tapAt(deskWith({ litter: { ...litter, ...lyingAt(id, at) } }), at),
      ).toEqual({ kind: "pickUp", id })
    const desk = deskOf(world)!
    const by = { x: at.x, y: behind.y + behind.height }
    for (const y of [middleOf(desk).y, front.y + 1]) {
      const lies = lyingAt(PILLOW.id, { x: at.x, y })
      const state = deskWith({ litter: { ...litter, ...lies } })
      expect(tapAt(state, by)).toBeNull()
    }
  })

  it("is an egg too, by the same rule", () => {
    const at = middleOf(behind)
    const egg = { id: "egg-1", place: at }
    const state = deskWith({
      litter: { ...deskWith().litter, [PILLOW.id]: { kind: "putAway" } },
      hen: { laid: 1, eggs: [egg] },
    })
    const takes = { kind: "takeEgg", id: egg.id }
    expect(tapAt(state, at)).toEqual(takes)
    const waits = waiting(1)
    const served = { ...state, guests: [waits] }
    expect(tapAt(served, at)).toEqual(takes)
    expect(tapAt(served, { ...at, x: waits.place.x })).toEqual(TALK)
  })
})
