import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import {
  NO_INPUT,
  type Direction,
  type Inputs,
  type PlayerInput,
} from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { randomBelow, seedRandom } from "@/src/sim/random"
import { quietInn as innWorld } from "../quietInn"
import { createGame, type GameState, type Keys } from "@/src/sim/state"
import { walk } from "@/src/sim/walking"
import {
  box,
  findRoom,
  roomAt,
  type GuestRoom,
  type InnDoor,
  type Place,
  type Rect,
  type World,
} from "@/src/sim/world"
import { areasOf } from "./areas"
import { deepFreeze, frozenTick } from "./frozen"
import { innBefore } from "./oldHallway"
import { inRoom } from "../places"
import { NO_SCENERY } from "@/src/sim/buildWorld"

const size = { y: 0, width: 60000, height: 60000 }
/** The den is to the right of the hall, with a gap. */
const DEN_X = 100000
const inHall = (x: number, y = 23000): Place => ({ x, y })
/** A spot in the den, from its top left corner. */
const inDen = (x: number, y: number): Place => ({ x: DEN_X + x, y })
const inside: Place = inDen(5000, 5000)

const guestRoom = (hook: Rect, label: string): GuestRoom => ({
  hallwayEntrance: inHall(31000, 23000),
  interiorEntrance: inside,
  guestDestination: inside,
  keySlot: { ...hook, room: "hall", label },
})

const door: InnDoor = {
  ...box(28000, 20000, 6400, 2000),
  to: { room: "den", marker: "inside" },
  id: "den/hall",
}

/** In the hall, from left to right: the den's hook, the loft's and a door. */
const world: World = {
  rooms: {
    hall: {
      ...size,
      x: 0,
      walls: [],
      furniture: [],
      floors: [],
      windows: [],
      lamps: [],
      scenery: NO_SCENERY,
      markers: {},
      doors: [door],
      litter: [],
      fixtures: [],
    },
    den: {
      ...size,
      x: DEN_X,
      walls: [],
      furniture: [],
      floors: [],
      windows: [],
      lamps: [],
      scenery: NO_SCENERY,
      markers: { inside },
      doors: [],
      litter: [],
      fixtures: [],
    },
  },
  playerStarts: [inHall(5000, 5000)],
  desk: inHall(5000, 5000),
  seats: [],
  guestRooms: {
    den: guestRoom(box(20000, 20000, 2000, 2000), "1"),
    loft: guestRoom(box(24000, 20000, 2000, 2000), "2"),
  },
}

const atDenHook = inHall(19000)
// Both hooks and the door are in reach, with the loft's hook the nearest.
const atAll = inHall(25000)
// The door and the loft's hook are in reach, with the door the nearer.
const atLoftAndDoor = inHall(28500)

const ann = { kind: "player", id: "ann" } as const
const bob = { kind: "player", id: "bob" } as const

const guest = (id: string) => ({ kind: "guest", id }) as const

const gameOf = (
  places: Record<string, Place>,
  keys: Keys = {},
  inWorld = world,
): GameState => {
  const game = createGame(inWorld, { seed: 1, players: [] })
  return {
    ...game,
    players: Object.entries(places).map(([id, place]) => ({ id, place })),
    keys: { ...game.keys, ...keys },
    guests: [],
    // With them gone, it would come soon, and nobody could walk or tap.
  }
}

/** What a tap would do for each player, by id. */
const tapsIn = (state: GameState, inWorld = world, config = CONFIG) => {
  deepFreeze([inWorld, state, config])
  return Object.fromEntries(
    state.players.map((player) => [
      player.id,
      interactionsOf(inWorld, state, player, config).tap,
    ]),
  )
}

const take = (room: string) => ({ kind: "takeKey", room })
const giveBack = (room: string) => ({ kind: "returnKey", room })
const open = { kind: "door", door: "den/hall", opens: true }

describe("what a tap at the rack would do", () => {
  it("is to take the key hanging there, for whoever is near it", () => {
    const places = {
      ann: atDenHook,
      bob: inDen(atDenHook.x, atDenHook.y),
      cid: inHall(50000),
    }
    expect(tapsIn(gameOf(places))).toEqual({
      ann: take("den"),
      bob: null,
      cid: null,
    })
  })

  it("is to put back the key the player carries", () => {
    const places = { ann: atDenHook, bob: atLoftAndDoor }
    const keys = { den: ann, loft: bob }
    expect(tapsIn(gameOf(places, keys))).toEqual({
      ann: giveBack("den"),
      bob: giveBack("loft"),
    })
  })

  it("passes over a hook that would do nothing, for one further or a door", () => {
    const tapOf = (place: Place, keys: Keys) =>
      tapsIn(gameOf({ ann: place }, keys)).ann
    // Someone else has the nearest key.
    expect(tapOf(atAll, { loft: bob })).toEqual(take("den"))
    expect(tapOf(atAll, { loft: bob, den: ann })).toEqual(giveBack("den"))
    expect(tapOf(atAll, { loft: bob, den: guest("gus") })).toEqual(open)
    // Carrying a key, the only other hook in reach is another key's.
    expect(tapOf(atAll, { den: ann })).toEqual(giveBack("den"))
    expect(tapOf(atLoftAndDoor, { den: ann })).toEqual(open)
  })

  it("tells a guest from a player with the same id", () => {
    expect(tapsIn(gameOf({ ann: atDenHook }, { den: guest("ann") }))).toEqual({
      ann: null,
    })
    const carriedByGuest = gameOf({ ann: atLoftAndDoor }, { den: guest("ann") })
    expect(tapsIn(carriedByGuest)).toEqual({ ann: take("loft") })
  })

  it("goes ahead of a door, even a nearer one", () => {
    expect(tapsIn(gameOf({ ann: atLoftAndDoor, bob: inHall(30000) }))).toEqual({
      ann: take("loft"),
      bob: open,
    })
  })

  it("is at the nearest of the hooks that would do something", () => {
    // The centres are at 21000 and 25000.
    const places = { ann: inHall(22999), bob: inHall(23001), cid: atAll }
    expect(tapsIn(gameOf(places))).toEqual({
      ann: take("den"),
      bob: take("loft"),
      cid: take("loft"),
    })
  })

  it("has the reach in the config", () => {
    const state = gameOf({ ann: inHall(21000, 22100) })
    const tapWith = (reach: number) =>
      tapsIn(state, world, { ...CONFIG, reach }).ann
    expect(tapWith(100)).toEqual(take("den"))
    expect(tapWith(99)).toBeNull()
  })
})

const press = { ...NO_INPUT, interactPressed: true, interactHeld: true }

/** The players who press E together, in the order they are listed. */
const pressing = (...ids: string[]): Inputs =>
  Object.fromEntries(ids.map((id) => [id, press]))

describe("a tap at the rack", () => {
  it("takes the key, and the next puts it back", () => {
    const start = gameOf({ ann: atDenHook, bob: inside })
    const taken = frozenTick(world, start, pressing("ann"))
    expect(taken).toEqual({
      ...start,
      step: 1,
      keys: { den: ann, loft: "rack" },
    })
    expect(taken.players).toBe(start.players)
    const back = frozenTick(world, taken, pressing("ann"))
    expect(back).toEqual({ ...start, step: 2 })
  })

  it("does nothing more while E is held", () => {
    let state = gameOf({ ann: atDenHook })
    state = frozenTick(world, state, pressing("ann"))
    const { keys } = state
    for (let i = 0; i < 10; i += 1) {
      state = frozenTick(world, state, {
        ann: { ...NO_INPUT, interactHeld: true },
      })
      expect(state.keys).toBe(keys)
    }
  })
})

describe("two players at the rack in the same step", () => {
  const both = pressing("ann", "bob")

  /** The keys after both press, with the players listed either way round. */
  const keysAfter = (state: GameState) => {
    const players = state.players.toReversed()
    return [state, { ...state, players }].map((each) => {
      const next = frozenTick(world, each, both)
      // Nobody goes through the door beside the rack, or anywhere else.
      expect(next.players.map(({ place }) => place)).toEqual(
        each.players.map(({ place }) => place),
      )
      return next.keys
    })
  }

  it("give the key both reach for to whoever is listed first", () => {
    const start = gameOf({ ann: atLoftAndDoor, bob: atAll })
    expect(keysAfter(start)).toEqual([
      { den: "rack", loft: ann },
      { den: "rack", loft: bob },
    ])
  })

  it("give the loser nothing else, even with another key in reach", () => {
    const start = gameOf({ ann: atAll, bob: atAll, cid: atAll })
    const next = frozenTick(world, start, pressing("cid", "bob", "ann"))
    expect(next.keys).toEqual({ den: "rack", loft: ann })
    expect(next.players).toBe(start.players)
  })

  it("take a key each", () => {
    const start = gameOf({ ann: atDenHook, bob: atAll })
    expect(keysAfter(start)).toEqual([
      { den: ann, loft: bob },
      { den: ann, loft: bob },
    ])
  })

  it("put a key each back", () => {
    const start = gameOf({ ann: atAll, bob: atAll }, { den: ann, loft: bob })
    expect(keysAfter(start)).toEqual([
      { den: "rack", loft: "rack" },
      { den: "rack", loft: "rack" },
    ])
  })

  it("put one back and take the other", () => {
    const start = gameOf({ ann: atDenHook, bob: atAll }, { den: ann })
    expect(keysAfter(start)).toEqual([
      { den: "rack", loft: bob },
      { den: "rack", loft: bob },
    ])
  })

  it("can't take a key in the step the other puts it back", () => {
    const start = gameOf({ ann: atDenHook, bob: atDenHook }, { den: ann })
    expect(keysAfter(start)).toEqual([
      { den: "rack", loft: "rack" },
      { den: "rack", loft: "rack" },
    ])
    const back = frozenTick(world, start, both)
    const next = frozenTick(world, back, pressing("bob"))
    expect(next.keys).toEqual({ den: bob, loft: "rack" })
  })

  it("each do as their hint said when one puts a key back", () => {
    // The key is still ann's as the step begins, so bob's tap is at the door.
    const start = gameOf({ ann: atAll, bob: atLoftAndDoor }, { loft: ann })
    for (const players of [start.players, start.players.toReversed()]) {
      const next = frozenTick(world, { ...start, players }, both)
      expect(next.keys).toEqual({ den: "rack", loft: "rack" })
      expect(next.doors).toEqual({ "den/hall": true })
      const places = Object.fromEntries(
        next.players.map(({ id, place }) => [id, place]),
      )
      expect(places).toEqual({ ann: atAll, bob: atLoftAndDoor })
    }
  })
})

describe("a key someone carries", () => {
  it("stays with them as they open a door", () => {
    const start = gameOf({ ann: inHall(30000), bob: atAll }, { den: ann })
    const opened = frozenTick(world, start, pressing("ann", "bob"))
    expect(opened.doors).toEqual({ "den/hall": true })
    expect(opened.keys).toEqual({ den: ann, loft: bob })
    const later = frozenTick(world, opened, pressing("ann"))
    expect(later.doors).toEqual({ "den/hall": false })
    expect(later.keys).toBe(opened.keys)
  })

  it("goes through an open door with them, and stays with them", () => {
    const { "hallway-door": atDoor } = innWorld.rooms.lobby.markers
    const game = gameOf({ ann: atDoor }, { "room-3": ann }, innWorld)
    const start = { ...game, doors: { ...game.doors, "hallway/lobby": true } }
    const west = { ...NO_INPUT, moveX: -1 } as const
    let state: GameState = start
    for (let step = 0; step < 20; step += 1) {
      state = frozenTick(innWorld, state, { ann: west })
    }
    expect(roomAt(innWorld, state.players[0].place)).toBe("hallway")
    expect(state.keys).toBe(start.keys)
  })

  it("leaves a step that goes on the same from a copy sent as JSON", () => {
    const state = gameOf({ ann: atDenHook, bob: atAll }, { den: ann })
    const copy = JSON.parse(JSON.stringify(state)) as GameState
    const inputs = pressing("ann", "bob")
    expect(frozenTick(world, copy, inputs)).toStrictEqual(
      frozenTick(world, state, inputs),
    )
  })
})

describe("a key beside mud", () => {
  const mud = {
    ...{ ...atDenHook, width: 2000, height: 1000, id: "mud", work: 0 },
  }
  const hold = { ...NO_INPUT, interactHeld: true }
  const muddy = { ...gameOf({ ann: atDenHook, bob: atDenHook }), mud: [mud] }

  it("is taken by a quick tap, when let go", () => {
    const waiting = frozenTick(world, muddy, pressing("ann"))
    expect(waiting.keys).toBe(muddy.keys)
    const next = frozenTick(world, waiting, {})
    expect(next.keys).toEqual({ den: ann, loft: "rack" })
    expect(next.players).toStrictEqual(muddy.players)
    expect(next.mud).toEqual([mud])
  })

  it("stays on the rack while holding cleans, and after", () => {
    let state = frozenTick(world, muddy, pressing("ann"))
    for (let i = 0; i < CONFIG.tapSteps; i += 1) {
      state = frozenTick(world, state, { ann: hold })
    }
    expect(state.mud[0].work).toBe(1)
    state = frozenTick(world, state, {})
    expect(state.keys).toBe(muddy.keys)
  })

  it("can be taken by a friend while one waits, whose tap does nothing", () => {
    const waiting = frozenTick(world, muddy, pressing("ann"))
    const letGo = { ...NO_INPUT, interactPressed: true }
    const taken = frozenTick(world, waiting, { ann: hold, bob: letGo })
    expect(taken.keys).toEqual({ den: bob, loft: "rack" })
    const next = frozenTick(world, taken, {})
    expect(next.keys).toBe(taken.keys)
    expect(next.players).toStrictEqual(muddy.players)
  })
})

/** Below both hooks and left of the third door, as near as walls allow. */
const atRack: Place = inRoom("hallway", { x: 57600, y: 20801 }, innBefore)
/** In front of the third door, with hook 1 in reach. */
const atThirdDoor: Place = inRoom("hallway", { x: 61000, y: 20801 }, innBefore)

describe("the rack beside a door", () => {
  // The third door leads to the manager's room.
  const { entrance } = innBefore.rooms["manager-room"].markers

  it("gives a key, which goes into a room and comes back to its hook", () => {
    const places = { ann: atRack, bob: entrance }
    const start = gameOf(places, {}, innBefore)
    const taken = frozenTick(innBefore, start, pressing("ann"))
    expect(taken.keys).toEqual({ "room-3": "rack", "room-1": ann })
    expect(tapsIn(taken, innBefore).ann).toEqual(giveBack("room-1"))

    let state: GameState = {
      ...taken,
      players: [
        {
          id: "ann",
          place: inRoom("hallway", { x: 64000, y: 20801 }, innBefore),
        },
      ],
    }
    state = frozenTick(innBefore, state, pressing("ann"))
    expect(state.doors["hallway/manager-room"]).toBe(true)
    expect(state.keys).toBe(taken.keys)
    // Its rooms are apart, so nobody can walk through: she is put in it.
    state = { ...state, players: [{ id: "ann", place: entrance }] }
    state = frozenTick(innBefore, state, pressing("ann"))
    expect(roomAt(innBefore, state.players[0].place)).toBe("manager-room")
    expect(state.doors["hallway/manager-room"]).toBe(false)
    expect(state.keys).toBe(taken.keys)

    state = { ...state, players: [{ id: "ann", place: atThirdDoor }] }
    state = frozenTick(innBefore, state, pressing("ann"))
    expect(state.keys).toEqual(start.keys)
    expect(state.players[0].place).toEqual(atThirdDoor)
  })

  it("is ahead of the third door only where a tap at it would do something", () => {
    const places = { ann: atThirdDoor, bob: atThirdDoor }
    const start = gameOf(places, {}, innBefore)
    const next = frozenTick(innBefore, start, pressing("ann", "bob"))
    expect(next.keys).toEqual({ "room-3": "rack", "room-1": ann })
    expect(next.players).toBe(start.players)
    // Bob can't use the rack now, so his next tap is at the door.
    const later = frozenTick(innBefore, next, pressing("bob"))
    expect(later.doors["hallway/manager-room"]).toBe(true)
    expect(later.players).toBe(next.players)
    expect(later.keys).toBe(next.keys)
  })
})

/*
 * Taps all over the hallway. A hook counts only if a tap there does something:
 * one whose key is with the guest, or another than the key carried, hides no
 * door and no other hook.
 */
describe("where the rack and the doors can be used from", () => {
  const hook3 = [
    "y 144-144: x 544-560",
    "y 152-152: x 528-576",
    "y 160-168: x 520-584",
    "y 176-192: x 512-592",
    "y 200-208: x 520-584",
    "y 216-216: x 528-576",
    "y 224-224: x 544-560",
  ]
  const hook1 = [
    "y 144-144: x 584-600",
    "y 152-152: x 568-616",
    "y 160-168: x 560-624",
    "y 176-192: x 552-632",
    "y 200-208: x 560-624",
    "y 216-216: x 568-616",
    "y 224-224: x 584-600",
  ]
  const doors = [
    "y 160-160: x 96-160 352-416 608-672",
    "y 168-168: x 80-176 336-432 592-688",
    "y 176-184: x 72-184 328-440 584-696",
    "y 192-224: x 64-192 320-448 576-704",
    "y 232-240: x 72-184 328-440 584-696",
    "y 248-248: x 80-176 336-432 592-688",
    "y 256-256: x 96-160 352-416 608-672",
  ]
  // The hooks go ahead of the manager's door, beside them.
  const doorsPast1 = [
    "y 160-160: x 96-160 352-416 608-672",
    "y 168-168: x 80-176 336-432 592-688",
    "y 176-184: x 72-184 328-440 600-696",
    "y 192-192: x 64-192 320-448 600-704",
    "y 200-208: x 64-192 320-448 592-704",
    "y 216-216: x 64-192 320-448 584-704",
    "y 224-224: x 64-192 320-448 576-704",
    "y 232-240: x 72-184 328-440 584-696",
    "y 248-248: x 80-176 336-432 592-688",
    "y 256-256: x 96-160 352-416 608-672",
  ]
  const doorsPast2 = [
    "y 160-160: x 96-160 352-416 632-672",
    "y 168-168: x 80-176 336-432 632-688",
    "y 176-184: x 72-184 328-440 640-696",
    "y 192-192: x 64-192 320-448 640-704",
    "y 200-208: x 64-192 320-448 632-704",
    "y 216-216: x 64-192 320-448 624-704",
    "y 224-224: x 64-192 320-448 576-576 608-704",
    "y 232-240: x 72-184 328-440 584-696",
    "y 248-248: x 80-176 336-432 592-688",
    "y 256-256: x 96-160 352-416 608-672",
  ]

  type Holder = "rack" | "player" | "guest"
  it.each<[Holder, Holder, Record<string, string[]>]>([
    [
      "rack",
      "rack",
      {
        // Where both are in reach, the nearer one counts.
        "takeKey room-3": [
          "y 144-144: x 544-560",
          "y 152-152: x 528-568",
          "y 160-168: x 520-568",
          "y 176-192: x 512-568",
          "y 200-208: x 520-568",
          "y 216-216: x 528-568",
          "y 224-224: x 544-560",
        ],
        "takeKey room-1": [
          "y 144-144: x 584-600",
          "y 152-152: x 576-616",
          "y 160-168: x 576-624",
          "y 176-192: x 576-632",
          "y 200-208: x 576-624",
          "y 216-216: x 576-616",
          "y 224-224: x 584-600",
        ],
        door: doorsPast2,
      },
    ],
    ["player", "rack", { "returnKey room-3": hook3, door: doorsPast1 }],
    ["rack", "player", { "returnKey room-1": hook1, door: doorsPast2 }],
    ["guest", "rack", { "takeKey room-1": hook1, door: doorsPast2 }],
    ["rack", "guest", { "takeKey room-3": hook3, door: doorsPast1 }],
    ["player", "guest", { "returnKey room-3": hook3, door: doorsPast1 }],
    ["guest", "player", { "returnKey room-1": hook1, door: doorsPast2 }],
    ["guest", "guest", { door: doors }],
  ])("with key 3: %s, key 1: %s", (one, two, expected) => {
    const holderOf = { rack: "rack", player: ann, guest: guest("gus") } as const
    const keys = { "room-3": holderOf[one], "room-1": holderOf[two] }
    const areas = areasOf(innBefore.rooms.hallway, (x, y) => {
      const place = inRoom("hallway", { x, y }, innBefore)
      // Its right and bottom edges are in no room.
      if (findRoom(innBefore, place) !== "hallway") return null
      const state = gameOf({ ann: place }, keys, innBefore)
      const { ann: tap } = tapsIn(state, innBefore)
      if (!tap) return null
      return "room" in tap ? `${tap.kind} ${tap.room}` : tap.kind
    })
    expect(areas).toEqual(expected)
  })
})

describe("the rack of the inn", () => {
  it("gives the next key along to a press under a hook whose key is gone", () => {
    const [first, second] = Object.keys(innWorld.guestRooms)
    const { keySlot } = innWorld.guestRooms[first]
    const { y } = innWorld.rooms.lobby.floors[0]
    const under = {
      x: keySlot.x + keySlot.width / 2,
      y: y + CONFIG.playerHalfSize,
    }
    const start = createGame(innWorld, { seed: 1, players: [] })
    const keys = { ...start.keys, [first]: { kind: "player", id: "bob" } }
    const state: GameState = {
      ...start,
      players: [{ id: "ann", place: under }],
      guests: [],
      keys: keys as Keys,
    }
    const next = frozenTick(innWorld, state, { ann: press })
    expect(next.keys).toEqual({
      ...keys,
      [second]: { kind: "player", id: "ann" },
    })
  })
})

describe("keys in random play", () => {
  const ids = ["ann", "bob", "cid", "dee"]
  // Below the hooks, beside the manager's door, which is the way out.
  const slots = Object.values(innWorld.guestRooms).map(({ keySlot }) => keySlot)
  const left = Math.min(...slots.map(({ x }) => x))
  const right = Math.max(...slots.map(({ x, width }) => x + width))
  const atHooks = {
    x: Math.round((left + right) / 2),
    y: inRoom("lobby", { x: 0, y: 4.6 * 3200 }).y,
  }

  it.each([1, 2, 3, 4, 5])("are never lost or doubled, seed %i", (seed) => {
    let random = seedRandom(seed)
    const draw = (max: number) => {
      const next = randomBelow(random, max)
      random = next.random
      return next.value
    }
    const places = Object.fromEntries(ids.map((id) => [id, atHooks]))
    const gus = guest("gus")
    // With an odd seed, a guest has the first key, which nobody may touch.
    const isGuestIn = seed % 2 === 1
    const startKeys: Keys = isGuestIn ? { "room-3": gus } : {}
    let state = gameOf(places, startKeys, innWorld)
    const seen = { taken: 0, returned: 0, contested: 0, carriedAway: 0 }
    const ways = new Map<string, Pick<PlayerInput, "moveX" | "moveY">>()

    for (let step = 0; step < 3000; step += 1) {
      const inputs = Object.fromEntries(
        ids.map((id): [string, PlayerInput] => {
          if (step === 0 || draw(8) === 0) {
            // Wanders, but always back towards the rack or a room's door.
            const { place } = state.players.find((each) => each.id === id)!
            const name = roomAt(innWorld, place)
            const [{ x, y, width, height }] = innWorld.rooms[name].doors
            const goal =
              name === "lobby"
                ? atHooks
                : { x: x + width / 2, y: y + height / 2 }
            const back = (axis: "x" | "y") =>
              Math.sign(goal[axis] - place[axis]) as Direction
            const way = () => ([-1, 0, 1] as const)[draw(3)]
            ways.set(id, {
              moveX: draw(2) ? back("x") : way(),
              moveY: draw(2) ? back("y") : way(),
            })
          }
          const interactPressed = draw(2) === 0
          const interactHeld = draw(2) === 0
          const buttons = { interactPressed, interactHeld, choice: null }
          return [id, { ...ways.get(id)!, ...buttons }]
        }),
      )
      const next = frozenTick(innWorld, state, inputs)

      expect(Object.keys(next.keys)).toEqual(Object.keys(innWorld.guestRooms))
      const carriers = Object.values(next.keys).flatMap((holder) =>
        holder !== "rack" && holder.kind === "player" ? [holder.id] : [],
      )
      expect(new Set(carriers).size).toBe(carriers.length)
      for (const id of carriers) expect(ids).toContain(id)
      if (isGuestIn) expect(next.keys["room-3"]).toEqual(gus)

      for (const [room, holder] of Object.entries(next.keys)) {
        const before = state.keys[room]
        if (holder === before) continue
        // A key only ever goes between the rack and someone who pressed E.
        const person = holder === "rack" ? before : holder
        if (person === "rack") throw new Error("The key didn't move")
        expect([holder, before]).toContain("rack")
        expect(inputs[person.id].interactPressed).toBe(true)
        seen[holder === "rack" ? "returned" : "taken"] += 1
      }
      const walked = {
        ...state,
        players: state.players.map((player) =>
          walk(innWorld, state.doors, player, inputs[player.id], CONFIG),
        ),
      }
      const wanted = Object.entries(tapsIn(walked, innWorld)).flatMap(
        ([id, tap]) =>
          tap?.kind === "takeKey" && inputs[id].interactPressed
            ? [tap.room]
            : [],
      )
      const isContested = new Set(wanted).size < wanted.length
      if (isContested) seen.contested += 1

      // The order of the players matters only for who gets a contested key.
      const players = state.players.toReversed()
      const reversed = frozenTick(innWorld, { ...state, players }, inputs)
      expect({
        ...reversed,
        players: reversed.players.toReversed(),
        keys: isContested ? next.keys : reversed.keys,
      }).toStrictEqual(next)
      if (
        next.players.some(
          ({ id, place }) =>
            roomAt(innWorld, place) !== "lobby" && carriers.includes(id),
        )
      ) {
        seen.carriedAway += 1
      }
      state = next
    }
    for (const count of Object.values(seen)) expect(count).toBeGreaterThan(0)
  })
})
