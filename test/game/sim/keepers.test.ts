import { describe, expect, it } from "vitest"
import { KINDS } from "@/scripts/count/fourDays"
import { Keeper } from "@/scripts/count/keeper"
import { Team } from "@/scripts/count/team"
import { roomOf } from "@/src/game/sim/residents"
import { WING_TRIALS } from "@/src/game/sim/tryWing"
import type { ProjectId } from "@/src/sim/projects"
import { goOut } from "@/src/game/sim/leaving"
import { knowsOfCaptive, toBuildNow } from "@/scripts/count/lacks"
import { Standstill } from "@/scripts/count/standstill"
import type { WholeState } from "@/src/game/sim/state"
import { tick } from "@/src/game/sim/tick"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { dayOf, timeOf } from "@/src/sim/clock"
import { innWorld } from "@/src/sim/rooms"
import { lobbySeats } from "@/src/game/sim/places"
import { besideArmorer } from "./atBench"
import {
  atTime,
  begun,
  emptied,
  livingHere,
  withoutAskers,
  withTown,
} from "./days"

/* The bots of the count at the inn, with what only an inn with a town has. */

/** By far enough to fetch a key and bring it. */
const A_WHILE = 1500

/** So late that they stay in, with nobody at the desk, a room to give, and the baker without one in a seat of the lobby. */
const evening = (id: string): WholeState => {
  const { down: place } = lobbySeats(innWorld).find((each) => each.id === id)!
  const baker = { thanked: ["ann"], seat: id, place }
  const inn = livingHere(emptied(begun(), "room-1"), { baker }, false)
  const late = atTime(inn, 21 * 60)
  const guests = late.guests.filter(({ room }) => room !== null)
  const arrivals = { ...late.arrivals, day: today(late), due: [] }
  return { ...late, guests, arrivals }
}
const today = (state: WholeState) => dayOf(timeOf(state, CONFIG), CONFIG)
/** As a bot keeps the inn until something is so, or for a while. */
const kept = (
  from: WholeState,
  isSo: (state: WholeState) => boolean,
  most = A_WHILE,
  /** What is so in each step again, whatever is done about it */
  always: (state: WholeState) => WholeState = (state) => state,
) => {
  const ann = new Keeper("ann", true, KINDS.careful, 5, new Team())
  let state = from
  for (let i = 0; i < most && !isSo(state); i += 1)
    state = always(tick(innWorld, state, { ann: ann.play(state) }))
  return state
}
const hasRoom = (state: WholeState) => roomOf(state, "baker") !== undefined
const roomOnceKept = (from: WholeState) => roomOf(kept(from, hasRoom), "baker")

describe("a bot that keeps the inn", () => {
  const seats = lobbySeats(innWorld).map(({ id }) => id)

  it.each(seats)("gives a room to somebody who sits in %s", (id) => {
    expect(roomOnceKept(evening(id))).toBeDefined()
  })

  it("does so too once it has put away the linen in its arms", () => {
    const state = evening(seats[0])
    const linen = {
      "linen-9": { kind: "carried", by: "ann", is: "used" },
    } as const
    expect(roomOnceKept({ ...state, linen })).toBeDefined()
  })

  it("gives up on a mouse that it can't get out of a corner, and sees to the rest", () => {
    // Behind the cabinet at the end of the passage, with somebody close by.
    const { passage } = innWorld.rooms
    const cabinet = passage.furniture.find(({ kind }) => kind === "cabinet")!
    const y = cabinet.y + cabinet.height + CONFIG.playerHalfSize - 1
    const place = { x: cabinet.x + cabinet.width + 800, y }
    const cornered = { place, random: 3, sits: 10 ** 6 }
    const from = evening(seats[0])
    const close = { ...place, x: cabinet.x - CONFIG.playerHalfSize - 1 }
    const withMouse = (state: WholeState): WholeState => ({
      ...state,
      mice: { ...state.mice, "room-3": cornered },
    })
    const players = from.players.map((each) => ({ ...each, place: close }))
    const state = withMouse({ ...from, players })
    const later = kept(state, hasRoom, 3 * A_WHILE, withMouse)
    expect(roomOf(later, "baker")).toBeDefined()
  })

  it("wins back the wing: the way in, the light in its hallway, and a room", () => {
    const trial = { seed: 5, players: ["ann"] }
    const stageOf = ({ projects }: WholeState) => projects!["east-wing"]?.stage
    const begins = WING_TRIALS["town-wing"](innWorld, trial)
    const stock = { ...begins.town!.stock, wood: 5, metal: 5 }
    // Only the wing is to be done, on an evening with nobody there.
    const { "east-wing": wing } = begins.projects!
    const rooms = Object.keys(innWorld.guestRooms)
    const late = atTime(rooms.reduce(emptied, withoutAskers(begins)), 20 * 60)
    const first = withTown(
      {
        ...{ ...late, projects: { "east-wing": wing } },
        arrivals: { ...late.arrivals, day: today(late), due: [] },
      },
      { stock },
    )
    const isIn = kept(first, (state) => stageOf(state) === 1)
    expect(stageOf(isIn)).toBe(1)
    const isLit = kept(isIn, (state) => stageOf(state) === undefined)
    expect(stageOf(isLit)).toBeUndefined()
    const { guestRooms } = innWorld.wings!["east-wing"]
    const isOpen = (state: WholeState) =>
      guestRooms.some((room) => !state.projects![room as ProjectId])
    expect(isOpen(kept(isLit, isOpen, 2 * A_WHILE))).toBe(true)
  })

  it("has the armorer make something of metal to spare, and closes his panel", () => {
    const rich = besideArmorer(["ann"], 20)
    const later = kept(rich, ({ town }) => town!.owns.length > 0)
    expect(later.town!.owns).not.toHaveLength(0)
    const closed = kept(later, ({ town }) => town!.looks === undefined)
    expect(closed.town!.looks).toBeUndefined()
  })
})

describe("what a bot builds first", () => {
  const having = (wood: number, first?: ProjectId) => {
    const inn = begun(["ann"], 5, false)
    const stock = { ...inn.town!.stock, wood, metal: 0 }
    return toBuildNow(withTown(inn, { stock }), first)
  }

  it("is the kitchen, with nothing taken for anything else that it needs", () => {
    expect(having(1)).toEqual([])
    expect(having(2)).toEqual(["kitchen"])
    expect(having(4)).toEqual(["kitchen", "room-4"])
  })

  it("is the wing, if they are after that", () => {
    expect(having(2, "east-wing")).toEqual(["east-wing"])
    expect(having(4, "east-wing")).toEqual(["east-wing", "kitchen"])
  })
})

describe("a bot that goes out", () => {
  it("looks for who is shut in out there only once it has heard of them", () => {
    const inn = withTown(begun(), { heard: [] })
    const { town } = goOut(inn, inn.town!)
    const { who } = town!.night!.captive!
    expect(knowsOfCaptive(town!)).toBe(false)
    expect(knowsOfCaptive({ ...town!, heard: [who] })).toBe(true)
  })
})

describe("standing still for good", () => {
  const TILE = CONFIG.unitsPerTile
  const seen = (placeAt: (step: number) => { x: number; y: number } | null) => {
    const still = new Standstill(100)
    for (let step = 0; step <= 200; step += 1)
      if (still.sees(placeAt(step), step)) return step
    return null
  }

  it("is told of who stays in one place, also if they fidget there", () => {
    expect(seen(() => ({ x: 0, y: 0 }))).not.toBeNull()
    expect(
      seen((step) => ({ x: (step % 3) * 0.5 * TILE, y: 0 })),
    ).not.toBeNull()
  })

  it("isn't of who gets about, or lies in bed", () => {
    expect(seen((step) => ({ x: step * 0.1 * TILE, y: 0 }))).toBeNull()
    expect(seen((step) => (step % 90 === 0 ? null : { x: 0, y: 0 }))).toBeNull()
  })
})
