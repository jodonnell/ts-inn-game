import { describe, expect, it } from "vitest"
import { bedOf } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { doorTowards } from "@/src/sim/doors"
import { interactionsOf } from "@/src/sim/interaction"
import { roomsToGiveIn } from "@/src/sim/openRooms"
import { nextRepair } from "@/src/sim/repairs"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { isStuck } from "@/src/sim/walking"
import { roomAt } from "@/src/sim/world"
import { nextWing } from "@/src/sim/shop"
import { comingInn, growthOf, worldOf } from "@/src/sim/wings"
import { frozenTick } from "./frozen"
import { emptyInn } from "./sallysDay"
import { HOUR } from "./saturday"

/*
 * The first wing that the inn can grow by: see wings.ts. Nothing of it is in the world of
 * the inn before it is open.
 */

const WING = nextWing(world, {})!
const wing = world.wings![WING]
const LOBBY = roomAt(world, world.desk)
const OLD = Object.keys(world.guestRooms)
const OPENING = 4

const inn = (day: number, opensOn: number | null): GameState => ({
  ...emptyInn(day, 12 * HOUR),
  ...(opensOn !== null && { wings: { [WING]: { opensOn } } }),
})
const step = (state: GameState) => {
  const next = frozenTick(world, state)
  expect(stateOf(next, world)).toBe(next)
  return next
}
/** Its first step, on the day as which it opens */
const opened = step(inn(OPENING, OPENING))
const grown = worldOf(world, opened)

describe("the inn before a wing is open", () => {
  it("has nothing of the wing", () => {
    for (const state of [inn(OPENING, null), inn(OPENING, OPENING + 1)]) {
      const next = step(state)
      expect(worldOf(world, next)).toBe(world)
      expect(Object.keys(next.keys)).toEqual(OLD)
    }
    for (const room of [wing.hallway, ...wing.guestRooms])
      expect(world.rooms).not.toHaveProperty([room])
  })

  it("can be known with each wing that it will have, one after the other", () => {
    const all = growthOf(world)
    expect(all[0]).toBe(world)
    expect(all[1]).toBe(grown)
    expect(all).toHaveLength(1 + Object.keys(world.wings!).length)
    expect(growthOf(grown)).toEqual(all.slice(1))
    expect(growthOf({ ...world, wings: undefined })).toHaveLength(1)
  })

  it("is known to become the one with the wing as soon as that is bought", () => {
    expect(comingInn(world, inn(OPENING, null))).toBeUndefined()
    expect(comingInn(world, inn(OPENING, OPENING + 2))).toBe(grown)
    expect(comingInn(world, opened)).toBeUndefined()
  })

  it("is known to become the one with the wing that opens first of two", () => {
    const [, other] = Object.keys(world.wings!)
    const wings = (first: number, second: number) => ({
      ...inn(OPENING, null),
      wings: { [WING]: { opensOn: first }, [other]: { opensOn: second } },
    })
    expect(comingInn(world, wings(5, 6))).toBe(grown)
    expect(comingInn(world, wings(5, 5))).toBe(growthOf(world).at(-1))
  })

  it("can't have it open before its day", () => {
    const wings = { [WING]: { opensOn: OPENING + 1, isOpen: true as const } }
    expect(stateOf({ ...opened, wings }, world)).toBeNull()
  })

  it("can't build one that there isn't", () => {
    const wings = { nowhere: { opensOn: OPENING } }
    expect(stateOf({ ...inn(OPENING, null), wings }, world)).toBeNull()
  })
})

describe("a wing that opens", () => {
  it("has its guest rooms with a bathroom each, off a hallway that joins the lobby", () => {
    expect(Object.keys(grown.guestRooms)).toEqual([...OLD, ...wing.guestRooms])
    const toWing = doorTowards(grown, LOBBY, [wing.hallway])
    expect(toWing).not.toBeNull()
    for (const room of wing.guestRooms) {
      const { bathroom, hallwayEntrance } = grown.guestRooms[room]
      expect(grown.rooms).toHaveProperty([bathroom!])
      expect(roomAt(grown, hallwayEntrance)).toBe(wing.hallway)
      expect(doorTowards(grown, LOBBY, [room])).toBe(toWing)
    }
  })

  it("leaves the rest of the inn as it was, and is new itself", () => {
    for (const [name, { webs = [], boards = [] }] of Object.entries(
      grown.rooms,
    )) {
      const before = world.rooms[name]
      expect(webs).toEqual(before?.webs ?? [])
      expect(boards).toEqual(before?.boards ?? [])
    }
    for (const [id, isOpen] of Object.entries(inn(OPENING, null).doors))
      expect(opened.doors[id]).toBe(isOpen)
  })

  it("has the door to it open as any other", () => {
    const { to, id } = grown.rooms[wing.hallway].doors.find(
      (door) => door.to.room === LOBBY,
    )!
    const place = grown.rooms[LOBBY].markers[to.marker]
    const back = grown.rooms[LOBBY].doors.find(
      (door) => door.to.room === wing.hallway,
    )!
    const state = { ...opened, players: [{ id: "ann", place }] }
    const { tap } = interactionsOf(grown, state, state.players[0], CONFIG)
    expect(tap).toEqual({ kind: "door", door: back.id, opens: true })
    expect(opened.doors).toHaveProperty([id])
  })

  it("has some rooms boarded up, to be repaired one after the other", () => {
    expect(wing.boardedUp.length).toBeGreaterThan(0)
    expect(opened.closedRooms).toEqual(wing.boardedUp)
    const isOpen = (room: string) => !wing.boardedUp.includes(room)
    expect(roomsToGiveIn(grown, opened)).toEqual([
      ...OLD,
      ...wing.guestRooms.filter(isOpen),
    ])
    const [first] = wing.boardedUp
    // Money alone, however much the storm's rooms cost besides
    expect(nextRepair(grown, opened, CONFIG)).toMatchObject({
      ...{ room: first, price: CONFIG.repair.boardedUp },
      needs: { wood: 0, metal: 0 },
    })
    const paid = { ...opened, reopensOn: { [first]: OPENING + 1 } }
    expect(stateOf(paid, world)).toBe(paid)
  })

  it("has its other rooms filthy, to be made up", () => {
    for (const room of wing.guestRooms) {
      const isFilthy = !wing.boardedUp.includes(room)
      const bed = opened.fixtures[bedOf(grown, room)!.id]
      expect(bed.done).toBe(!isFilthy)
      const mud = opened.mud.filter(({ id }) => id.endsWith(room))
      expect(mud.length > 0).toBe(isFilthy)
    }
  })

  it("has its keys within reach, also with a guest to talk to at the desk", () => {
    const { lobby } = grown.rooms
    // Hardly off the wall or the desk
    const clear = CONFIG.playerHalfSize + CONFIG.unitsPerTile / 20
    const all = { ...opened, closedRooms: [] }
    for (const room of wing.guestRooms) {
      const { keySlot } = grown.guestRooms[room]
      // As close to the wall as one gets, right before the hook or as near to that as one can
      const place = {
        x: lobby.floors[0].x + clear,
        y: Math.min(
          Math.max(keySlot.y + keySlot.height / 2, lobby.floors[0].y + clear),
          lobby.furniture.find(({ kind }) => kind === "desk")!.y - clear,
        ),
      }
      expect(isStuck(place, lobby, CONFIG), room).toBe(false)
      const ann = { id: "ann", place }
      const tapWith = (change: Partial<GameState>) =>
        interactionsOf(
          grown,
          { ...all, ...change, players: [ann] },
          ann,
          CONFIG,
        ).tap
      expect(tapWith({})).toEqual({ kind: "takeKey", room })
      const guests = createGame(world, { seed: 1, players: ["ann"] }).guests
      expect(tapWith({ guests }), room).toEqual({ kind: "takeKey", room })
      const keys = { ...all.keys, [room]: { kind: "player", id: "ann" } }
      expect(tapWith({ keys } as Partial<GameState>)).toEqual({
        ...{ kind: "returnKey", room },
      })
    }
  })

  it("opens once, as its day begins", () => {
    let state: GameState = {
      ...emptyInn(OPENING - 1, 24 * HOUR - 1),
      wings: { [WING]: { opensOn: OPENING } },
    }
    while (!state.wings![WING].isOpen) state = step(state)
    const { mud, closedRooms } = state
    for (let i = 0; i < 50; i += 1) state = step(state)
    expect(state.mud).toEqual(mud)
    expect(state.closedRooms).toEqual(closedRooms)
  })
})
