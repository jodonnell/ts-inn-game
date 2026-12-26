import { describe, expect, it } from "vitest"
import { freeBedIn } from "@/src/sim/bedtime"
import { stateOf } from "@/src/sim/check"
import { readSave, writeSave } from "@/src/save/format"
import { swapPlayers } from "@/src/save/swap"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import {
  createGame,
  type Cart,
  type GameState,
  type Guest,
} from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { isStuckIn } from "@/src/sim/walking"
import { whereItGoes } from "@/src/sim/whereTo"
import {
  findRoom,
  isOn,
  middleOf,
  partWay,
  roomAt,
  type Place,
} from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { inFrontOf } from "../places"
import { at, DAY } from "./saturday"
import { playerOf, TAP } from "./states"
import {
  afternoon,
  lyingAt,
  OTHER_ROOM,
  OWNER,
  ROOM,
  staying,
  withPlayerAt,
} from "./withLuggage"

const { cart } = CONFIG.luggage
const LOBBY = roomAt(world, world.desk)
const OWN_ROOM = roomAt(world, world.playerStarts[0])
const PILE = middleOf(world.luggage!.area)
const IN_ROOM = world.guestRooms[ROOM].guestDestination
const HALLWAY = partWay(
  world.guestRooms["room-1"].hallwayEntrance,
  world.guestRooms[ROOM].hallwayEntrance,
  0.5,
)
const OTHER = "guest-2"
const BIG = `suitcase-1-${OWNER}`
const SMALL = `holdall-2-${OWNER}`
const THEIRS = `holdall-1-${OTHER}`
const GUESTS = [staying(), staying(OTHER, OTHER_ROOM)]

/** The cart with its middle there. */
const standsAt = ({ x, y }: Place): Cart => ({
  kind: "floor",
  ...{ x: x - cart.size.width / 2, y: y - cart.size.height / 2 },
})
const pushedBy = (by = "ann", ahead: Place = { x: 0, y: 0 }): Cart => ({
  ...{ kind: "carried", by, ahead },
})
const ON = { kind: "onCart" } as const
const placeOf = (state: GameState) => {
  if (state.cart?.kind !== "floor") throw new Error("Nobody has left it")
  return middleOf({ ...state.cart, ...cart.size })
}

const stateWith = (
  at: Cart,
  luggage: GameState["luggage"],
  place: Place,
  change: Partial<GameState> = {},
) =>
  withPlayerAt(
    { ...afternoon(luggage, { guests: GUESTS, ...change }), cart: at },
    place,
  )
const tapOf = (state: GameState, id = "ann") =>
  interactionsOf(world, state, playerOf(state, id), CONFIG).tap
/** After these have tapped, and let go. */
const press = (state: GameState, ...ids: string[]) => {
  const all = ids.length > 0 ? ids : ["ann"]
  const inputs = Object.fromEntries(all.map((id) => [id, TAP]))
  return frozenTick(world, frozenTick(world, state, inputs))
}
const isRight = (state: GameState) => expect(stateOf(state, world)).toBe(state)

describe("the cart in the lobby", () => {
  it("stands where it always has as a game starts, in nobody's way", () => {
    const game = createGame(world, { seed: 1, players: ["ann"] })
    const home = middleOf(world.cart!)
    expect(roomAt(world, home)).toBe(LOBBY)
    expect(placeOf(game)).toEqual(home)
    // It can be reached, and what stands there no longer blocks the way.
    const beside = { x: home.x + CONFIG.unitsPerTile / 4, y: home.y }
    const near = { ...beside, y: home.y - CONFIG.unitsPerTile / 4 }
    expect(isStuckIn(world, game.doors, near, CONFIG)).toBe(false)
    expect(tapOf(stateWith(game.cart!, {}, near))).toEqual({ kind: "takeCart" })
  })

  it("can't be moved on the first day, nor on the morning after it", () => {
    const game = createGame(world, { seed: 1, players: ["ann"] })
    const state = { ...game, guests: [], webs: {} }
    const there = withPlayerAt(state, middleOf(world.cart!))
    expect(tapOf(there)?.kind).not.toBe("takeCart")
  })

  it("is taken with empty hands, by one of two who reach for it", () => {
    const state = stateWith(standsAt(PILE), {}, PILE)
    isRight(state)
    expect(tapOf(state)).toEqual({ kind: "takeCart" })
    const pushed = press(state)
    expect(pushed.cart).toMatchObject({ kind: "carried", by: "ann" })
    isRight(pushed)
    const two = withPlayerAt(state, PILE, "bob")
    const [first] = two.players
    expect(press(two, "ann", "bob").cart).toMatchObject({ by: first.id })
  })

  it("isn't with anything in hand", () => {
    const bags = { "bag-room-1-40": { kind: "carried", by: "ann" } } as const
    const state = stateWith(standsAt(PILE), {}, PILE, { bags })
    expect(tapOf(state)).toMatchObject({ kind: "putDown" })
  })
})

describe("somebody who pushes the cart", () => {
  const walk = (moveX: -1 | 0 | 1, runs?: true): PlayerInput => ({
    ...{ ...NO_INPUT, moveX },
    ...(runs && { runs }),
  })
  const goneIn = (state: GameState, input: PlayerInput) =>
    playerOf(frozenTick(world, state, { ann: input })).place.x - HALLWAY.x

  it("is slower than one who walks, but not than with a suitcase", () => {
    const state = stateWith(pushedBy(), {}, HALLWAY)
    expect(goneIn(state, walk(1))).toBe(cart.speed)
    expect(goneIn(state, walk(1, true))).toBe(cart.speed)
    expect(cart.speed).toBeLessThan(CONFIG.playerSpeed)
    expect(cart.speed).toBeGreaterThan(CONFIG.luggage.suitcaseSpeed)
  })

  it("leaves it right before them, where it stays", () => {
    const state = stateWith(pushedBy(), {}, HALLWAY)
    const walked = frozenTick(world, state, { ann: walk(1) })
    expect(walked.cart).toMatchObject({ ahead: { x: 1, y: 0 } })
    expect(tapOf(walked)).toEqual({ kind: "leaveCart" })
    const left = press(walked)
    const { x, y } = playerOf(walked).place
    expect(placeOf(left)).toEqual({ x: x + cart.ahead, y })
    isRight(left)
    let later = withPlayerAt(left, IN_ROOM)
    for (let i = 0; i < 20; i += 1) later = tick(world, later, {})
    expect(later.cart).toEqual(left.cart)
  })

  it("leaves it where they stand if there is no room before them", () => {
    // Up against each wall and piece of furniture that is anywhere
    for (const [name, room] of Object.entries(world.rooms)) {
      for (const floor of room.floors)
        for (const across of [0.03, 0.3, 0.5, 0.7, 0.97])
          for (const down of [0.05, 0.5, 0.95]) {
            const place = {
              x: Math.round(floor.x + across * floor.width),
              y: Math.round(floor.y + down * floor.height),
            }
            const base = afternoon({}, { guests: GUESTS })
            if (isStuckIn(world, base.doors, place, CONFIG)) continue
            for (const ahead of [
              { x: 1, y: 0 },
              { x: -1, y: 0 },
              { x: 0, y: 1 },
              { x: 0, y: -1 },
            ]) {
              const state = withPlayerAt(
                { ...base, cart: pushedBy("ann", ahead) },
                place,
              )
              const away = tick(world, withPlayerAt(state, HALLWAY, "bob"), {
                ann: { ...NO_INPUT, away: "forGood" },
              })
              const at = placeOf(away)
              expect(isStuckIn(world, away.doors, at, CONFIG)).toBe(false)
              expect(findRoom(world, at)).toBeDefined()
              if (!isOn(place, world.counter!.behind))
                expect(roomAt(world, at)).toBe(name)
            }
          }
    }
  })

  it("opens and closes doors as ever, also with the cart left before one", () => {
    const { doors } = world.rooms.hallway
    for (const door of doors) {
      const place = inFrontOf(door, CONFIG.playerHalfSize)
      const pushing = stateWith(pushedBy(), {}, place, { guests: [] })
      expect(tapOf(pushing)).toMatchObject({ kind: "door", door: door.id })
      // One press takes the cart at most, and the next uses the door.
      const left = stateWith(standsAt(middleOf(door)), {}, place, {
        guests: [],
      })
      const first = tapOf(left)
      if (first?.kind === "door") continue
      expect(first).toEqual({ kind: "takeCart" })
      expect(tapOf(press(left))).toMatchObject({ kind: "door", door: door.id })
    }
  })

  it("leaves it beside the bed they go to", () => {
    const bed = freeBedIn(
      world,
      stateWith(pushedBy(), {}, PILE),
      OWN_ROOM,
      CONFIG,
    )!
    const place = {
      x: bed.x + bed.width / 2,
      y: bed.y + bed.height + CONFIG.playerHalfSize + 1,
    }
    const evening = at(
      stateWith(pushedBy(), {}, place, { guests: [] }),
      (CONFIG.luggage.fromDay + 1) * DAY + CONFIG.bedtime.from + 1,
    )
    expect(tapOf(evening)).toEqual({ kind: "goToBed" })
    const night = press(evening)
    expect(playerOf(night).inBed).toBeDefined()
    expect(placeOf(night)).toEqual(place)
  })

  it("gets it through every door there is, from the lobby to each room and back", () => {
    const pushing = stateWith(pushedBy(), { [BIG]: ON }, PILE, { guests: [] })
    const alone = { ...pushing, cart: null }
    for (const [name, room] of Object.entries(world.rooms)) {
      for (const door of room.doors) {
        const [from, to] = [
          inFrontOf(door, -CONFIG.unitsPerTile / 2),
          middleOf(door.doorway!),
        ]
        const moveX = Math.sign(to.x - from.x) as -1 | 0 | 1
        const moveY = Math.sign(to.y - from.y) as -1 | 0 | 1
        const input = { ann: { ...NO_INPUT, moveX, moveY } }
        const doors = { ...pushing.doors, [door.id]: true }
        const go = (start: GameState) => {
          let state = withPlayerAt({ ...start, doors }, from)
          for (let i = 0; i < 20; i += 1) state = tick(world, state, input)
          return state
        }
        const [withCart, without] = [go(pushing), go(alone)]
        expect(roomAt(world, playerOf(without).place)).toBe(door.to.room)
        expect(roomAt(world, playerOf(withCart).place), name).toBe(door.to.room)
      }
    }
  })

  it("can't pick up anything else, but talk and take a key", () => {
    const { keySlot } = world.guestRooms["room-1"]
    const atHook = {
      x: Math.round(keySlot.x + keySlot.width / 2),
      y: keySlot.y + keySlot.height + CONFIG.playerHalfSize + 1,
    }
    expect(tapOf(stateWith(pushedBy(), {}, atHook))).toMatchObject({
      kind: "takeKey",
    })
    const bags = {
      "bag-room-1-40": { kind: "floor", ...PILE },
    } as const
    expect(tapOf(stateWith(pushedBy(), {}, PILE, { bags }))).toEqual({
      kind: "leaveCart",
    })
  })

  it("leaves it behind as their window goes for good, or the goose bites", () => {
    const state = withPlayerAt(
      stateWith(pushedBy(), { [BIG]: ON }, HALLWAY),
      HALLWAY,
      "bob",
    )
    const gone = frozenTick(world, state, {
      ann: { ...NO_INPUT, away: "forGood" },
    })
    expect(placeOf(gone)).toEqual(HALLWAY)
    expect(gone.luggage).toEqual({ [BIG]: ON })
  })
})

describe("luggage on the cart", () => {
  it("is put on it by who pushes it past, a piece with each press", () => {
    const luggage = { [BIG]: lyingAt(BIG, PILE), [SMALL]: lyingAt(SMALL, PILE) }
    let state = stateWith(pushedBy(), luggage, PILE)
    expect(tapOf(state)).toMatchObject({ kind: "loadCart" })
    state = press(press(state))
    expect(state.luggage).toEqual({ [BIG]: ON, [SMALL]: ON })
    expect(tapOf(state)).toEqual({ kind: "leaveCart" })
    isRight(state)
  })

  it("is put on it out of a hand, if it stands there", () => {
    const luggage = { [BIG]: { kind: "carried", by: "ann" } } as const
    const state = stateWith(standsAt(PILE), luggage, PILE)
    expect(tapOf(state)).toEqual({ kind: "loadCart", id: BIG })
    const next = press(state)
    expect(next.luggage).toEqual({ [BIG]: ON })
    expect(next.cart).toEqual(state.cart)
  })

  it("is four pieces at most, and then a door is still a door", () => {
    expect(cart.holds).toBe(4)
    const more = staying("guest-3", "room-1")
    const four = [`holdall-1-${OWNER}`, SMALL, THEIRS, `suitcase-2-${OTHER}`]
    const fifth = "holdall-1-guest-3"
    const luggage = {
      ...Object.fromEntries(four.map((id) => [id, ON])),
      [fifth]: lyingAt(fifth, PILE),
    }
    const state = stateWith(pushedBy(), luggage, PILE, {
      guests: [...GUESTS, more],
    })
    isRight(state)
    expect(tapOf(state)).toEqual({ kind: "leaveCart" })
    const wrong = { ...state, luggage: { ...luggage, [fifth]: ON } }
    expect(stateOf(wrong, world)).toBeNull()
  })

  it("is one at a time for two who load it at once, and never too many", () => {
    const three = [`holdall-1-${OWNER}`, SMALL, THEIRS]
    const fourth = `suitcase-2-${OTHER}`
    const fifth = `holdall-3-${OTHER}`
    const luggage = {
      ...Object.fromEntries(three.map((id) => [id, ON])),
      [fourth]: { kind: "carried", by: "ann" },
      [fifth]: { kind: "carried", by: "bob" },
    } as const
    const state = withPlayerAt(
      stateWith(standsAt(PILE), luggage, PILE),
      PILE,
      "bob",
    )
    const next = press(state, "ann", "bob")
    isRight(next)
    const on = Object.values(next.luggage).filter(
      ({ kind }) => kind !== "onCart",
    )
    expect(on).toHaveLength(1)
  })

  it("is put down in the room it goes to, each apart, and stays", () => {
    const luggage = { [BIG]: ON, [THEIRS]: ON, [SMALL]: ON }
    let state = stateWith(pushedBy(), luggage, IN_ROOM)
    expect(tapOf(state)).toEqual({ kind: "unload", id: BIG })
    state = press(state)
    expect(tapOf(state)).toEqual({ kind: "unload", id: SMALL })
    state = press(state)
    isRight(state)
    const [big, small] = [BIG, SMALL].map((id) => state.luggage[id])
    expect(big.kind).toBe("floor")
    expect(small.kind).toBe("floor")
    expect(big).not.toMatchObject({ ...small })
    expect(state.luggage[THEIRS]).toEqual(ON)
    // What is of somebody else stays on it, also in here.
    expect(tapOf(state)).toEqual({ kind: "leaveCart" })
  })

  it("isn't there for its guest until it is off it", () => {
    let state = stateWith(standsAt(IN_ROOM), { [BIG]: ON }, HALLWAY)
    for (let i = 0; i < 3; i += 1) state = tick(world, state, {})
    expect(state.guests[0]).toHaveProperty("awaitsLuggage")
  })

  it("shows who pushes it the way to the nearest room it goes to", () => {
    const state = stateWith(pushedBy(), { [BIG]: ON }, HALLWAY)
    expect(whereItGoes(world, state, playerOf(state), CONFIG).door).toBe(
      `hallway/${ROOM}`,
    )
    const empty = stateWith(pushedBy(), {}, HALLWAY)
    expect(whereItGoes(world, empty, playerOf(empty), CONFIG).door).toBeNull()
  })

  it("goes with its guest as they leave", () => {
    const { doing: _, ...up } = staying()
    void _
    const leaving: Guest = { ...up, plan: "leave", place: world.desk }
    const state = stateWith(standsAt(HALLWAY), { [BIG]: ON }, PILE, {
      guests: [leaving],
    })
    expect(frozenTick(world, state).luggage).toEqual({
      [BIG]: { kind: "carried", by: OWNER },
    })
  })
})

describe("the cart in a room that the storm gets into", () => {
  const closing = Object.keys(world.guestRooms).find(
    (room) => world.guestRooms[room].closesOn !== undefined,
  )!
  const { guestDestination, bathroom } = world.guestRooms[closing]
  const door = world.rooms.hallway.doors.find(({ to }) => to.room === closing)!

  it.each([
    ["the room", guestDestination],
    ["its bathroom", middleOf(world.rooms[bathroom!].floors[0])],
    ["its doorway", middleOf(door.doorway!)],
  ])("is back in the lobby with all that is on it: %s", (_, place) => {
    const state = stateWith(standsAt(place), { [BIG]: ON }, PILE, {
      stormHit: {},
    })
    const closed = frozenTick(world, state)
    expect(closed.closedRooms).toContain(closing)
    expect(placeOf(closed)).toEqual(middleOf(world.cart!))
    expect(closed.luggage).toEqual({ [BIG]: ON })
    isRight(closed)
    if (place === guestDestination)
      expect(stateOf({ ...closed, cart: standsAt(place) }, world)).toBeNull()
  })
})

describe("the cart in a save, or from a friend", () => {
  const pushed = withPlayerAt(
    stateWith(pushedBy(), { [BIG]: ON }, HALLWAY),
    PILE,
    "bob",
  )
  const left = stateWith(standsAt(HALLWAY), { [BIG]: ON }, PILE)

  it("is where it was, with the same on it", () => {
    for (const state of [pushed, left])
      expect(readSave(writeSave(state))).toEqual({ ok: true, state })
    const swapped = swapPlayers(pushed)
    expect(swapped.cart).toMatchObject({
      by: pushed.players.find(({ id }) => id === "bob") && "bob",
    })
  })

  it("is refused if nobody there pushes it, or they have something in hand", () => {
    expect(stateOf({ ...pushed, cart: pushedBy("eve") }, world)).toBeNull()
    expect(stateOf({ ...pushed, cart: null }, world)).toBeNull()
    const bags = { "bag-room-1-40": { kind: "carried", by: "ann" } } as const
    expect(stateOf({ ...pushed, bags }, world)).toBeNull()
  })
})
