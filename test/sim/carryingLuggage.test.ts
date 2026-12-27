import { describe, expect, it } from "vitest"
import { cartOnFloor } from "@/src/sim/cart"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { isFullyClean, wrongIn } from "@/src/sim/faults"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { thingOf } from "@/src/sim/litter"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { whereItGoes } from "@/src/sim/whereTo"
import { isOn, middleOf, type Place } from "@/src/sim/world"
import { partWay } from "../places"
import { frozenTick } from "./frozen"
import { playerOf, TAP } from "./states"
import {
  afternoon,
  HOLDALL,
  lyingAt,
  OTHER_ROOM,
  OWNER,
  ROOM,
  staying,
  SUITCASE,
  withPlayerAt,
} from "./withLuggage"

const PIECES = [SUITCASE, HOLDALL]
const PILE = middleOf(world.luggage!.area)
const IN_ROOM = world.guestRooms[ROOM].guestDestination
/** Between the doors of two rooms, out of reach of both. */
const HALLWAY = partWay(
  world.guestRooms["room-1"].hallwayEntrance,
  world.guestRooms[ROOM].hallwayEntrance,
  0.5,
)
const held = (by = "ann") => ({ kind: "carried", by }) as const

const tapOf = (state: GameState, id = "ann") =>
  interactionsOf(world, state, playerOf(state, id), CONFIG).tap
/** After they have tapped, and let go. */
const press = (state: GameState, ...ids: string[]) =>
  frozenTick(
    world,
    frozenTick(
      world,
      state,
      Object.fromEntries((ids.length ? ids : ["ann"]).map((id) => [id, TAP])),
    ),
  )
/** One of these lies in the lobby, and ann stands over it. */
const waiting = (id: string, change: Partial<GameState> = {}) =>
  withPlayerAt(afternoon({ [id]: lyingAt(id, PILE) }, change), PILE)
/** She has it in hand, and stands somewhere. */
const holding = (id: string, place: Place, change: Partial<GameState> = {}) =>
  withPlayerAt(afternoon({ [id]: held() }, change), place)

describe.each(PIECES)("luggage in the lobby: %s", (id) => {
  it("is picked up once its guest has a room", () => {
    const state = waiting(id)
    expect(stateOf(state, world)).toBe(state)
    expect(tapOf(state)).toEqual({ kind: "pickUp", id })
    expect(press(state).luggage).toEqual({ [id]: held() })
  })

  it("waits, and is in nobody's way, until then", () => {
    const asks: Guest = { ...staying(), plan: "wait", room: null }
    const { doing: _, ...guest } = asks
    void _
    const state = waiting(id, { guests: [guest] })
    expect(stateOf(state, world)).toBe(state)
    expect(tapOf(state)).toBeNull()
  })

  it("is taken by one of two who reach for it at once", () => {
    const state = withPlayerAt(waiting(id), PILE, "bob")
    const next = press(state, "ann", "bob")
    expect(next.luggage).toEqual({
      [id]: held(state.players[0].id),
    })
  })

  it("isn't picked up with anything else in hand", () => {
    const cups = { "cup-1": held() }
    expect(tapOf(waiting(id, { cups }))).not.toMatchObject({ kind: "pickUp" })
    const other = `holdall-3-${OWNER}`
    const state = waiting(id)
    const luggage = { ...state.luggage, [other]: held() }
    expect(tapOf({ ...state, luggage })).toMatchObject({
      ...{ kind: "putDown", id: other },
    })
  })
})

describe.each(PIECES)("luggage in hand: %s", (id) => {
  it("is put down anywhere, and can be picked up there again", () => {
    const down = press(holding(id, HALLWAY))
    expect(down.luggage).toEqual({ [id]: lyingAt(id, HALLWAY) })
    expect(tapOf(down)).toEqual({ kind: "pickUp", id })
  })

  it("is there to stay once it is put down in its room, or the bathroom", () => {
    const { bathroom } = world.guestRooms[ROOM]
    // Out of reach of its door, and of the rail
    const free = [0.2, 0.35, 0.5, 0.65, 0.8]
      .flatMap((across) =>
        [0.2, 0.35, 0.5, 0.65, 0.8].map((down) => {
          const { x, y, width, height } = world.rooms[bathroom!].floors[0]
          return {
            x: Math.round(x + across * width),
            y: Math.round(y + down * height),
          }
        }),
      )
      .find((place) => tapOf(holding(id, place))?.kind === "putDown")!
    const places = [IN_ROOM, free]
    for (const place of places) {
      const state = holding(id, place)
      expect(tapOf(state)).toMatchObject({ kind: "putDown", id })
      const down = press(state)
      expect(down.luggage).toEqual({ [id]: lyingAt(id, place) })
      expect(tapOf(down)).not.toMatchObject({ kind: "pickUp" })
    }
  })

  it("can be picked up again if it is the wrong room", () => {
    const wrong = world.guestRooms[OTHER_ROOM].guestDestination
    const down = press(holding(id, wrong))
    expect(tapOf(down)).toEqual({ kind: "pickUp", id })
  })

  it("is put down by a player who leaves", () => {
    const state = withPlayerAt(holding(id, HALLWAY), HALLWAY, "bob")
    const next = frozenTick(world, state, {
      ann: { ...NO_INPUT, away: "forGood" },
    })
    expect(next.luggage).toEqual({ [id]: lyingAt(id, HALLWAY) })
  })

  it("is shown to go in its guest's room", () => {
    const state = holding(id, HALLWAY)
    expect(whereItGoes(world, state, playerOf(state), CONFIG)).toEqual({
      ...{ goals: [], door: `hallway/${ROOM}` },
    })
    const there = holding(id, IN_ROOM)
    expect(whereItGoes(world, there, playerOf(there), CONFIG).door).toBeNull()
  })
})

describe("a room with luggage in it", () => {
  it("is as clean and as ready as without", () => {
    const place = world.guestRooms[OTHER_ROOM].guestDestination
    const state = afternoon({ [SUITCASE]: lyingAt(SUITCASE, place) })
    expect(wrongIn(world, state, OTHER_ROOM)).toBeNull()
    expect(isFullyClean(world, state, OTHER_ROOM)).toBe(true)
  })
})

describe("a big suitcase", () => {
  const withKey = (state: GameState): GameState => ({
    ...state,
    keys: { ...state.keys, [OTHER_ROOM]: { kind: "player", id: "ann" } },
  })
  const { keySlot } = world.guestRooms[OTHER_ROOM]
  const atHook = {
    x: Math.round(keySlot.x + keySlot.width / 2),
    y: keySlot.y + keySlot.height + CONFIG.playerHalfSize + 1,
  }

  it("takes both hands, so none is free for a key", () => {
    expect(tapOf(withKey(waiting(SUITCASE)))).toBeNull()
    expect(tapOf(withKey(waiting(HOLDALL)))).toMatchObject({ kind: "pickUp" })
    expect(tapOf(holding(HOLDALL, atHook))).toMatchObject({ kind: "takeKey" })
    expect(tapOf(holding(SUITCASE, atHook))).not.toMatchObject({
      kind: "takeKey",
    })
  })

  it("leaves none for the key of who checks out to them either", () => {
    const { doing: _, ...guest } = staying()
    void _
    const leaving: Guest = { ...guest, plan: "checkOut", place: world.desk }
    const { x } = world.desk
    const behind = world.counter!.behind
    const across = { x, y: behind.y + behind.height }
    for (const [id, holder] of [
      [SUITCASE, "rack"],
      [HOLDALL, { kind: "player", id: "ann" }],
    ] as const) {
      const other = { ...staying("guest-2", OTHER_ROOM) }
      const piece = id.replace(OWNER, other.id)
      const state = holding(piece, across, { guests: [leaving, other] })
      const talks: GameState = {
        ...state,
        players: state.players.map((each) => ({
          ...each,
          talk: { guest: OWNER, line: "checksOut", since: state.step - 400 },
        })),
      }
      const next = frozenTick(world, talks, {
        ann: { ...NO_INPUT, choice: "thankThem" },
      })
      expect(next.payments).toHaveLength(1)
      expect(next.keys[ROOM]).toEqual(holder)
    }
  })

  it("slows who carries it, who can't run with it either", () => {
    const walk: PlayerInput = { ...NO_INPUT, moveX: 1 }
    const goneIn = (state: GameState, input: PlayerInput) =>
      playerOf(frozenTick(world, state, { ann: input })).place.x - HALLWAY.x
    const [heavy, light] = PIECES.map((id) => holding(id, HALLWAY))
    expect(goneIn(light, walk)).toBe(CONFIG.playerSpeed)
    expect(goneIn(light, { ...walk, runs: true })).toBe(CONFIG.running.speed)
    const slow = CONFIG.luggage.suitcaseSpeed
    expect(slow).toBeLessThan(CONFIG.playerSpeed)
    expect(goneIn(heavy, walk)).toBe(slow)
    expect(goneIn(heavy, { ...walk, runs: true })).toBe(slow)
  })
})

describe("a room that the storm gets into", () => {
  const [closing, { closesOn }] = Object.entries(world.guestRooms).find(
    ([, room]) => room.closesOn !== undefined,
  )!
  const inside = world.guestRooms[closing].guestDestination
  /** Nobody has the room, and it is to close, on a day after the one it was due on. */
  const about = (luggage: GameState["luggage"]) =>
    afternoon(luggage, { stormHit: {}, reopensOn: {} })

  it("closes with none of the luggage of others in it, which is in the lobby again", () => {
    expect(closesOn).toBeDefined()
    const luggage = {
      [SUITCASE]: lyingAt(SUITCASE, inside),
      [HOLDALL]: lyingAt(HOLDALL, HALLWAY),
    }
    const closed = frozenTick(world, about(luggage))
    expect(closed.closedRooms).toContain(closing)
    expect(closed.luggage[HOLDALL]).toEqual(luggage[HOLDALL])
    const { x, y } = closed.luggage[SUITCASE] as unknown as Place
    const { width, height } = CONFIG.luggage.sizes.suitcase
    expect(isOn(middleOf({ x, y, width, height }), world.luggage!.area)).toBe(
      true,
    )
    expect(stateOf(closed, world)).toBe(closed)
    const { [HOLDALL]: _, ...stuck } = luggage
    void _
    expect(stateOf({ ...closed, luggage: stuck }, world)).toBeNull()
  })
})

describe("somebody with things in their basket", () => {
  const towels = Object.keys(afternoon({}).litter).find(
    (each) => thingOf(world, each).thing.kind === "towels",
  )!
  /** Ann has a basket with something in it. */
  const withBasket = (state: GameState): GameState => ({
    ...state,
    litter: { ...state.litter, [towels]: held() },
    players: state.players.map((each) => ({ ...each, owns: ["basket"] })),
  })

  it.each(PIECES)(
    "keeps them beside luggage, which takes empty hands: %s",
    (id) => {
      const state = withBasket(waiting(id))
      expect(stateOf(state, world)).toBe(state)
      expect(tapOf(state)).toEqual({
        ...{ kind: "needsHands", of: { kind: "pickUp", id } },
      })
      const next = press(state)
      expect(next.litter[towels]).toEqual(held())
      expect(next.luggage).toEqual(state.luggage)
    },
  )

  it("keeps them beside the cart too", () => {
    const start = afternoon({})
    const cart = middleOf(cartOnFloor(start, CONFIG)!)
    const state = withBasket(withPlayerAt(start, cart))
    expect(tapOf(state)).toEqual({
      ...{ kind: "needsHands", of: { kind: "takeCart" } },
    })
    const next = press(state)
    expect(next.litter[towels]).toEqual(held())
    expect(next.cart).toEqual(state.cart)
  })
})
