import { anyGuestOf } from "../ui/inn"
import { describe, expect, it } from "vitest"
import { wayToBed } from "@/src/sim/beds"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { isInReach, isWithin } from "@/src/sim/reach"
import { innWorld } from "@/src/sim/rooms"
import {
  createGame,
  type GameState,
  type Guest,
  type Player,
} from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { isStuck, isStuckIn } from "@/src/sim/walking"
import {
  isOverlapping,
  middleOf,
  roomAt,
  type Door,
  type Litter,
  type OnWall,
  type Place,
  type Point,
  type Rect,
  type RoomMap,
} from "@/src/sim/world"
import { inRoom } from "../places"
import { quietInn } from "../quietInn"
import { largeInn, SIZED_INNS } from "../sizedInns"
import { askedAt, heardOut } from "./heard"

const TILE = CONFIG.unitsPerTile

/** The guest rooms behind the hallway, and in front of it */
const southOfHallway = Math.max(
  ...innWorld.rooms.hallway.floors.map(({ y, height }) => y + height),
)
const GUEST_ROOMS = Object.keys(innWorld.guestRooms)
const SOUTH_ROOMS = GUEST_ROOMS.filter(
  (map) => innWorld.rooms[map].y >= southOfHallway,
)
const NORTH_ROOMS = GUEST_ROOMS.filter((map) => !SOUTH_ROOMS.includes(map))

describe("the inn", () => {
  it("has a hallway with a door to each guest room, one to the closet, and one to the lobby", () => {
    const { hallway } = innWorld.rooms
    const { markers, doors, floors } = hallway
    expect(markers).toMatchObject({
      "room-5-door": inRoom("hallway", { x: 28800, y: 25600 }),
      "room-3-door": inRoom("hallway", { x: 83200, y: 25600 }),
      "room-1-door": inRoom("hallway", { x: 137600, y: 25600 }),
    })
    expect(doors.map(({ to }) => to)).toEqual([
      { room: "room-5", marker: "entrance" },
      { room: "room-3", marker: "entrance" },
      { room: "room-1", marker: "entrance" },
      { room: "room-4", marker: "entrance" },
      { room: "room-2", marker: "entrance" },
      { room: "supply-closet", marker: "entrance" },
      { room: "lobby", marker: "hallway-door" },
    ])
    const fromLeft = doors.slice(0, 3).map(({ x }) => x - hallway.x)
    expect(fromLeft).toEqual([25600, 80000, 134400])
    // At its right end, as one comes out at the left of the lobby
    const { x, width, facing } = doors.find(({ to }) => to.room === "lobby")!
    expect(facing).toBe("west")
    expect(x + width).toBe(floors[0].x + floors[0].width)
  })

  it("numbers the guest rooms from the lobby on, odd on the north side and even on the south", () => {
    const fromLobby = (rooms: readonly string[]) =>
      [...rooms]
        .sort((one, other) => innWorld.rooms[other].x - innWorld.rooms[one].x)
        .map((room) => Number(innWorld.guestRooms[room].keySlot.label))
    expect(fromLobby(NORTH_ROOMS)).toEqual(NORTH_ROOMS.map((_, i) => 2 * i + 1))
    expect(fromLobby(SOUTH_ROOMS)).toEqual(SOUTH_ROOMS.map((_, i) => 2 * i + 2))
  })

  it("has a way back through every door, to right in front of it", () => {
    for (const [map, { doors }] of Object.entries(innWorld.rooms)) {
      for (const { to, facing = "south", ...area } of doors) {
        const back = innWorld.rooms[to.room].doors.find(
          (door) => door.to.room === map,
        )!
        const { x, y } = innWorld.rooms[map].markers[back.to.marker]
        expect(isInReach({ x, y }, area, CONFIG)).toBe(true)
        const [middleX, middleY] = [
          area.x + area.width / 2,
          area.y + area.height / 2,
        ]
        if (facing === "south")
          expect([x, y > middleY]).toEqual([middleX, true])
        else if (facing === "north")
          expect([x, y < middleY]).toEqual([middleX, true])
        else expect([x > middleX, y]).toEqual([facing === "east", middleY])
      }
    }
  })

  it("has a price for each guest room, with the master bedroom's higher", () => {
    expect(CONFIG.roomPrices).toEqual({
      ...{ "room-1": 90, "room-2": 50, "room-3": 50 },
      ...{ "room-4": 50, "room-5": 50 },
    })
    expect(Object.keys(CONFIG.roomPrices)).toEqual(
      Object.keys(innWorld.guestRooms),
    )
  })

  it("starts with a bed made in every guest room but room 5", () => {
    const fixtures = Object.entries(innWorld.guestRooms).flatMap(([map]) =>
      innWorld.rooms[map].fixtures.map((fixture) => [
        map,
        fixture.id,
        fixture.type,
        fixture.workSteps,
        fixture.startsDone,
      ]),
    )
    expect(fixtures).toEqual([
      ["room-1", "bed-1", "bed", 80, true],
      ["room-2", "bed-2", "bed", 80, true],
      ["room-3", "bed-3", "bed", 80, true],
      ["room-4", "bed-4", "bed", 80, true],
      ["room-5", "bed-5", "bed", 80, false],
    ])
  })
})

const sizeOf = ({ floors }: RoomMap) =>
  floors.reduce((sum, { width, height }) => sum + width * height, 0)

describe.each(SIZED_INNS)("the inn's floor plan with %s", (_, world) => {
  /** The gap in the wall that a door is in, a tile deep. */
  const doorwayOf = ({ x, y, width, height, facing = "south" }: Door) =>
    ({
      south: { x, y: y - TILE, width, height },
      north: { x, y: y + height, width, height: TILE },
      east: { x: x - TILE, y, width: TILE, height },
      west: { x: x + width, y, width: TILE, height },
    })[facing]

  it("has each door meet the one it leads to, through one wall", () => {
    for (const [name, room] of Object.entries(world.rooms)) {
      for (const door of room.doors) {
        const back = world.rooms[door.to.room].doors.find(
          (each) => each.to.room === name,
        )!
        expect(doorwayOf(door), `${name} to ${door.to.room}`).toEqual(
          doorwayOf(back),
        )
      }
    }
  })

  it("has the guest rooms behind the hallway and in front of it, and the manager's behind the lobby", () => {
    const { hallway, lobby } = world.rooms
    const southOf = (room: RoomMap) =>
      Math.max(...room.floors.map(({ y, height }) => y + height))
    const northOf = (room: RoomMap) =>
      Math.min(...room.floors.map(({ y }) => y))
    const sides = Object.keys(world.guestRooms).map((map) => {
      const room = world.rooms[map]
      if (northOf(hallway) - southOf(room) === TILE) return "behind"
      if (northOf(room) - southOf(hallway) === TILE) return "in front"
      return `${map} is apart`
    })
    // Rooms 1, 3 and 5 behind, and Rooms 2 and 4 in front
    expect(sides.toSorted()).toEqual([
      ...["behind", "behind", "behind", "in front", "in front"],
    ])
    const manager = world.rooms["manager-room"]
    expect(northOf(lobby) - southOf(manager)).toBe(TILE)
  })

  it("has every floor in reach on foot from where players start, with the doors open", () => {
    const step = TILE / 8
    const doors = Object.fromEntries(
      Object.values(world.rooms).flatMap((room) =>
        room.doors.map(({ id }) => [id, true]),
      ),
    )
    const seen = new Set<string>()
    const reached: Point[] = []
    const next: Point[] = [world.playerStarts[0]]
    for (let at = next.pop(); at; at = next.pop()) {
      const key = `${at.x},${at.y}`
      if (seen.has(key)) continue
      seen.add(key)
      if (isStuckIn(world, doors, at, CONFIG)) continue
      reached.push(at)
      for (const by of [step, -step])
        next.push({ x: at.x + by, y: at.y }, { x: at.x, y: at.y + by })
    }
    for (const [name, room] of Object.entries(world.rooms))
      room.floors.forEach((floor, index) => {
        const isReached = reached.some((at) => isWithin(at, floor))
        expect(isReached, `floor ${index + 1} of ${name}`).toBe(true)
      })
  })

  it("has no window that looks into another room, though one may look out on the street", () => {
    for (const [name, room] of Object.entries(world.rooms)) {
      for (const { x, y, facing } of room.windows) {
        // Just past a wall a tile thick
        const out = TILE * 1.5
        const outside =
          facing === "south" ? { x, y: y - out } : { x: x - out, y }
        const into = Object.entries(world.rooms).find(([, other]) =>
          other.floors.some(
            (floor) => floor.kind !== "street" && isWithin(outside, floor),
          ),
        )
        expect(into?.[0], `a window of ${name}`).toBeUndefined()
      }
    }
  })
})

describe("the manager's room", () => {
  const room = innWorld.rooms["manager-room"]

  it("opens straight into the lobby, behind the desk", () => {
    expect(room.doors.map(({ to }) => to)).toEqual([
      { room: "lobby", marker: "manager-room-door" },
    ])
  })

  it("is smaller than a guest room", () => {
    expect(sizeOf(room)).toBeLessThan(sizeOf(innWorld.rooms["room-3"]) / 1.5)
  })

  it("is where every player starts, with room between them", () => {
    const { playerStarts } = innWorld
    expect(playerStarts.length).toBeGreaterThanOrEqual(4)
    const body = 2 * CONFIG.playerHalfSize
    playerStarts.forEach(({ x, y }, index) => {
      expect(roomAt(innWorld, { x, y })).toBe("manager-room")
      for (const other of playerStarts.slice(index + 1)) {
        const apart = Math.max(Math.abs(x - other.x), Math.abs(y - other.y))
        expect(apart).toBeGreaterThan(body)
      }
    })
  })

  it.each([
    ["first", "bed", 0],
    ["second", "daybed", 1],
  ])("has the %s player start right beside a %s", (_, kind, index) => {
    const { x, y } = innWorld.playerStarts[index]
    const place = room.furniture.find((piece) => piece.kind === kind)!
    // On its east side, where they get up from it
    const gap = x - CONFIG.playerHalfSize - (place.x + place.width)
    expect(gap).toBeGreaterThan(0)
    expect(gap).toBeLessThan(CONFIG.unitsPerTile / 4)
    expect(y).toBeGreaterThan(place.y)
    expect(y).toBeLessThan(place.y + place.height)
  })

  it("has nobody start where a press would open the door", () => {
    for (const start of innWorld.playerStarts)
      for (const door of room.doors)
        expect(isInReach(start, door, CONFIG)).toBe(false)
  })

  it("is no guest room, and has no key and no work in it", () => {
    expect(Object.keys(innWorld.guestRooms)).toEqual([
      ...["room-1", "room-2", "room-3", "room-4", "room-5"],
    ])
    expect(room.fixtures).toEqual([])
  })
})

describe("the lobby", () => {
  const { lobby } = innWorld.rooms
  const { desk } = innWorld
  const counter = innWorld.counter!
  const hooks = Object.values(innWorld.guestRooms).map(({ keySlot }) => keySlot)
  const front = lobby.furniture.find(({ kind }) => kind === "desk")!
  const doorOf = (room: string) =>
    lobby.doors.find(({ to }) => to.room === room)!
  const step = CONFIG.unitsPerTile / 8
  const isFree = (x: number, y: number) => !isStuck({ x, y }, lobby, CONFIG)
  /** Where bodies can get to from a spot, an eighth of a tile apart. */
  const reachedFrom = (
    { x, y }: Point,
    isIn: (at: Point) => boolean = () => true,
  ) => {
    const seen = new Set<string>()
    const next = [{ x, y }]
    for (let at = next.pop(); at; at = next.pop()) {
      const key = `${at.x},${at.y}`
      if (seen.has(key) || !isFree(at.x, at.y) || !isIn(at)) continue
      seen.add(key)
      for (const by of [step, -step]) {
        next.push({ x: at.x + by, y: at.y }, { x: at.x, y: at.y + by })
      }
    }
    return [...seen].map((key) => {
      const [x, y] = key.split(",").map(Number)
      return { x, y }
    })
  }

  it("has the manager's door and the keys behind the desk, side by side", () => {
    expect(roomAt(innWorld, desk)).toBe("lobby")
    const { x, y, width } = doorOf("manager-room")
    for (const hook of hooks) {
      expect(hook.room).toBe("lobby")
      // On the same wall, over the same stretch of floor
      expect(hook.y + hook.height).toBe(y)
      expect(hook.x).toBeGreaterThan(x + width)
      expect(hook.x + hook.width).toBeLessThan(front.x + front.width)
    }
    expect(x).toBeGreaterThanOrEqual(front.x)
    expect(front.y).toBeGreaterThan(y)
  })

  it("has a hook for each key in the order of their numbers, with room for five", () => {
    const inOrder = hooks.toSorted((one, other) => one.x - other.x)
    expect(inOrder.map(({ label }) => Number(label))).toEqual(
      hooks.map((_, index) => index + 1),
    )
    const apart = inOrder[1].x - inOrder[0].x
    inOrder.forEach(({ x }, index) => {
      expect(x - inOrder[0].x).toBe(index * apart)
    })
    // Five at the same spacing, from the first
    const five = [0, 1, 2, 3, 4].map((index) => ({
      ...inOrder[0],
      x: inOrder[0].x + index * apart,
    }))
    const home = doorOf("manager-room")
    const onWall = [...lobby.lamps, ...lobby.scenery.hanging].filter(
      ({ facing, y }) => facing === "south" && y === home.y,
    )
    for (const hook of five) {
      expect(hook.x).toBeGreaterThan(home.x + home.width)
      expect(hook.x + hook.width).toBeLessThan(front.x + front.width)
      // A press at a hook never opens the manager's door instead.
      const under = { x: hook.x + hook.width / 2, y: lobby.floors[0].y }
      expect(isInReach(under, home, CONFIG)).toBe(false)
      for (const each of onWall) {
        const width = "width" in each ? each.width : 0.3 * TILE
        const span = spanOf(each, width)
        const name = `${each.kind} by hook ${five.indexOf(hook) + 1}`
        expect(shared(span, [hook.x, hook.x + hook.width]), name).toBeLessThan(
          0,
        )
      }
    }
  })

  it("has the front door on that wall too, past the end of the desk", () => {
    const { x, y } = lobby.frontDoor!
    expect(y).toBe(doorOf("manager-room").y)
    expect(x).toBeGreaterThan(front.x + front.width)
    // It opens onto the street, as other doors do.
    const inFront = { x: x + CONFIG.unitsPerTile, y: y + 3200 }
    const game = createGame(innWorld, { seed: 1, players: ["ann"] })
    const state = { ...game, mud: [] }
    const ann = { id: "ann", place: inFront }
    expect(interactionsOf(innWorld, state, ann, CONFIG)).toEqual({
      tap: { kind: "door", door: doorOf("street").id, opens: true },
      hold: null,
    })
  })

  it("has the door to the hallway in front of the desk, on the left", () => {
    const { x, y, facing } = doorOf("hallway")
    expect(facing).toBe("east")
    expect(x).toBe(lobby.floors[0].x)
    expect(y).toBeGreaterThan(front.y + front.height)
  })

  it("has the guest wait by the bell, right across from the manager", () => {
    const bell = lobby.scenery.onTop.find(({ kind }) => kind === "bell")!
    expect(Math.abs(bell.x - desk.x)).toBeLessThan(CONFIG.unitsPerTile / 2)
    expect(bell.y).toBeGreaterThan(front.y)
    expect(bell.y).toBeLessThan(front.y + front.height)
    const gap = desk.y - front.y - front.height
    expect(gap).toBeGreaterThan(CONFIG.playerHalfSize)
    expect(gap).toBeLessThan(CONFIG.unitsPerTile)
    // Two steps at most to stand face to face
    const out = lobby.markers["manager-room-door"]
    expect(out.y).toBeLessThan(front.y)
    expect(Math.abs(out.x - desk.x)).toBeLessThanOrEqual(
      2 * CONFIG.unitsPerTile,
    )
  })

  it("has a desk that blocks the way, with one gap to walk around it", () => {
    const from = lobby.markers["manager-room-door"]
    const end = front.x + front.width
    const all = reachedFrom(from)
    expect(all.some(({ y }) => y > front.y + front.height)).toBe(true)
    // Not past its left end, nor over it
    const behind = reachedFrom(from, ({ x }) => x < end)
    expect(behind.length).toBeGreaterThan(50)
    for (const { y } of behind) expect(y).toBeLessThan(front.y)
  })

  it("has room for two to pass each other behind the desk", () => {
    const body = 2 * CONFIG.playerHalfSize
    for (let x = front.x + body; x <= front.x + front.width; x += step) {
      const free = reachedFrom(
        lobby.markers["manager-room-door"],
        (at) => at.y < front.y,
      ).filter((at) => at.x === x)
      const depths = free.map(({ y }) => y)
      expect(Math.max(...depths) - Math.min(...depths)).toBeGreaterThan(body)
    }
  })

  it("has a stove on the back wall, between the desk and the way out", () => {
    const stoves = Object.values(innWorld.rooms).flatMap(({ furniture }) =>
      furniture.filter(({ kind }) => kind === "stove"),
    )
    expect(stoves).toHaveLength(1)
    const [{ x, y, width }] = stoves
    expect(lobby.furniture).toContain(stoves[0])
    expect(y).toBe(lobby.floors[0].y)
    expect(x).toBeGreaterThan(front.x + front.width)
    expect(x + width).toBeLessThan(lobby.frontDoor!.x)
    // Nothing on the wall is right over it, where it is hot.
    const { hanging } = lobby.scenery
    for (const piece of [...hanging, ...lobby.windows]) {
      if (piece.facing === "east") continue
      const half = piece.width / 2
      const isPast = piece.x - half > x + 0.65 * width
      expect(isPast || piece.x + half < x + 0.35 * width).toBe(true)
    }
  })

  it("has one coffee machine, empty at first, away from doors and guests", () => {
    const machines = Object.values(innWorld.rooms).flatMap(({ fixtures }) =>
      fixtures.filter(({ type }) => type === "coffee"),
    )
    expect(machines).toHaveLength(1)
    const [machine] = machines
    expect(lobby.fixtures).toContain(machine)
    expect(machine.startsDone).toBe(false)
    // Against the wall on the right
    const { x: west, width: across } = lobby.floors[0]
    expect(machine.x + machine.width).toBe(west + across)
    // Right in front of it, E does nothing else.
    const inFront = {
      x: machine.x + machine.width / 2 - 1,
      y: machine.y + machine.height + CONFIG.playerHalfSize + 1,
    }
    expect(isStuck(inFront, lobby, CONFIG)).toBe(false)
    expect(isInReach(inFront, machine, CONFIG)).toBe(true)
    for (const door of lobby.doors)
      expect(isInReach(inFront, door, CONFIG)).toBe(false)
    expect(isWithin(inFront, innWorld.counter!.front)).toBe(false)
  })

  it("has a games table and a coat stand out of everyone's way", () => {
    const { x: west, width: across } = lobby.floors[0]
    for (const kind of ["games", "coatstand"]) {
      const piece = lobby.furniture.find((each) => each.kind === kind)!
      // Against the wall on the right
      expect(piece.x + piece.width, kind).toBe(west + across)
    }
  })

  it("has a carpet from the front door round to the bell", () => {
    const { rugs, onTop } = lobby.scenery
    const carpets = rugs.filter(({ kind }) => kind === "carpet")
    expect(carpets).toHaveLength(2)
    const [down, along] = carpets
    const door = lobby.frontDoor!
    const middle = door.x + door.width / 2
    expect(down.x + down.width / 2).toBe(middle)
    expect(down.y + down.height).toBe(along.y)
    expect(down.x + down.width).toBe(along.x + along.width)
    expect(isWithin(desk, along)).toBe(true)
    // It starts past the mat at the door.
    const mat = rugs.find(({ kind }) => kind === "welcome")!
    expect(isWithin({ x: middle, y: mat.y }, door)).toBe(true)
    expect(mat.y + mat.height).toBeLessThan(down.y)
    expect(onTop.some(({ kind }) => kind === "bell")).toBe(true)
  })

  it("has one cart for luggage", () => {
    const carts = lobby.furniture.filter(({ kind }) => kind === "cart")
    expect(carts).toHaveLength(1)
  })

  it("has all a reception needs on the desk, with a lamp at both ends", () => {
    const onDesk = lobby.scenery.onTop
      .filter((piece) => isWithin(piece, front))
      .toSorted((one, other) => one.x - other.x)
      .map(({ kind }) => kind)
    expect(onDesk).toEqual(["lamp", "register", "bell", "post", "lamp"])
  })

  it("has the phone on the desk, clear of all else on it", () => {
    const phone = innWorld.phone!
    expect(roomAt(innWorld, middleOf(phone))).toBe("lobby")
    const desk = lobby.furniture.find(({ kind }) => kind === "desk")!
    for (const x of [phone.x, phone.x + phone.width])
      for (const y of [phone.y, phone.y + phone.height])
        expect(isWithin({ x, y }, desk)).toBe(true)
    // As much as the widest of them, the guest book, goes to each side
    const clear = 0.2 * CONFIG.unitsPerTile
    for (const { x, kind } of lobby.scenery.onTop.filter((piece) =>
      isWithin(piece, desk),
    )) {
      const far = Math.max(phone.x - x, x - phone.x - phone.width)
      expect(far, kind).toBeGreaterThan(clear)
    }
  })

  it("has a clock and the founder on the wall where managers stand", () => {
    const behind = lobby.scenery.hanging.filter(
      ({ facing, x }) => facing === "south" && x < front.x + front.width,
    )
    expect(behind.map(({ kind }) => kind).sort()).toEqual(["clock", "portrait"])
  })

  it("has light, flowers and something to read where guests wait", () => {
    const { furniture, scenery } = lobby
    const table = furniture.find(({ kind }) => kind === "table")!
    const [side] = scenery.standing
    const on = (area: Rect) =>
      scenery.onTop.filter((piece) => isWithin(piece, area))
    expect(on(side).map(({ kind }) => kind)).toEqual(["lamp"])
    expect(on(table).map(({ kind }) => kind)).toEqual(
      expect.arrayContaining(["flowers", "newspapers"]),
    )
  })

  /** Several guests who complain, and so many who walk up to join them. */
  const guestsAtDesk = (count: number) => {
    const { guests } = createGame(innWorld, { seed: 1, players: ["ann"] })
    let state: GameState = {
      ...createGame(innWorld, { seed: 1, players: ["ann"] }),
      guests: Array.from({ length: count }, (_, i) => ({
        ...{ ...guests[0], id: `${i}`, plan: "return", room: "room-1" },
        place: lobby.markers["hallway-door"],
      })),
    }
    for (let i = 0; i < 400; i += 1) state = tick(innWorld, state, {})
    return state.guests
  }

  it("has guests queue clear of each other, furniture and doorways", () => {
    const guests = guestsAtDesk(5)
    const size = CONFIG.guestSize
    guests.forEach(({ plan, place }, index) => {
      expect(plan).toBe("complain")
      expect(place.y).toBe(desk.y)
      expect(isWithin(place, counter.front)).toBe(true)
      expect(isFree(place.x, place.y)).toBe(true)
      for (const { place: other } of guests.slice(index + 1)) {
        expect(Math.abs(place.x - other.x)).toBeGreaterThanOrEqual(size)
      }
      const { x, y, width, height } = doorOf("hallway")
      const around = { x: x - size, y, width: width + 2 * size, height }
      expect(isWithin(place, around)).toBe(false)
    })
  })

  it("has nothing in the way of guests between the desk and the doors", () => {
    const spots = guestsAtDesk(5).map(({ place }) => place)
    const { frontDoor, markers } = lobby
    const ends: Point[] = [
      markers["hallway-door"],
      // Where those from outside would come around the end of the desk
      { x: frontDoor!.x + frontDoor!.width / 2, y: desk.y },
    ]
    for (const from of ends) {
      for (const to of [desk, spots[4], ...ends]) {
        for (let share = 0; share <= 1; share += 1 / 64) {
          const x = Math.round(from.x + (to.x - from.x) * share)
          const y = Math.round(from.y + (to.y - from.y) * share)
          expect(isFree(x, y), `${x / 3200}, ${y / 3200}`).toBe(true)
        }
      }
    }
  })
})

describe("the street", () => {
  const { street, lobby } = innWorld.rooms
  const door = lobby.doors.find(({ to }) => to.room === "street")!

  it("is outside the front door, which is a door to it like any other", () => {
    expect(door).toMatchObject(lobby.frontDoor!)
    expect(door.doorway).toBeDefined()
    expect(street.doors.map(({ to }) => to)).toEqual([
      { room: "lobby", marker: "front-door" },
    ])
    expect(street.doors[0].id).toBe(door.id)
    expect(roomAt(innWorld, street.markers["front-door"])).toBe("street")
  })

  it("lies north of the lobby, beside the manager's room", () => {
    const manager = innWorld.rooms["manager-room"]
    const [floor] = street.floors
    expect(floor.kind).toBe("street")
    expect(floor.y + floor.height + TILE).toBe(lobby.floors[0].y)
    const eastOf = (room: RoomMap) =>
      Math.max(...room.floors.map(({ x, width }) => x + width))
    expect(floor.x).toBeGreaterThan(eastOf(manager))
    // A strip a few tiles deep, about as wide as the lobby
    expect(floor.height).toBeLessThanOrEqual(4 * TILE)
    expect(floor.width).toBeGreaterThanOrEqual(lobby.floors[0].width / 2)
  })

  it("is no guest room, and has no work, key or can of rubbish", () => {
    expect(Object.keys(innWorld.guestRooms)).not.toContain("street")
    expect(street.fixtures).toEqual([])
    expect(street.bin).toBeUndefined()
  })

  it("has the only big bin, against the wall across, in reach from its floor", () => {
    const all = Object.entries(innWorld.rooms).flatMap(([map, { dumpster }]) =>
      dumpster ? [map] : [],
    )
    expect(all).toEqual(["street"])
    const bin = street.dumpster!
    expect(street.furniture).toContainEqual({ ...bin, kind: "dumpster" })
    expect(bin.y).toBe(street.floors[0].y)
    // Right in front of it, where one would never open the front door instead
    const below = bin.y + bin.height + CONFIG.playerHalfSize + 1
    const front = { x: bin.x + bin.width / 2, y: below }
    expect(isStuck(front, street, CONFIG)).toBe(false)
    expect(isInReach(front, bin, CONFIG)).toBe(true)
    expect(isInReach(front, street.doors[0], CONFIG)).toBe(false)
  })

  it("is walked onto through the open front door, and a closed one is in the way", () => {
    const from = lobby.markers["front-door"]
    const start: GameState = {
      ...createGame(innWorld, { seed: 1, players: ["ann"] }),
      players: [{ id: "ann", place: from }],
      guests: [],
    }
    const north = { ...NO_INPUT, moveY: -1 as const }
    const walk = (state: GameState) => {
      let now = state
      for (let i = 0; i < 4 * CONFIG.stepsPerSecond; i += 1) {
        now = tick(innWorld, now, { ann: north }, CONFIG)
      }
      return roomAt(innWorld, now.players[0].place)
    }
    expect(walk(start)).toBe("lobby")
    expect(walk({ ...start, doors: { ...start.doors, [door.id]: true } })).toBe(
      "street",
    )
  })
})

describe("the supply closet", () => {
  const { hallway } = innWorld.rooms
  const closet = innWorld.rooms["supply-closet"]
  const toCloset = hallway.doors.find(({ to }) => to.room === "supply-closet")!
  const toLobby = hallway.doors.find(({ to }) => to.room === "lobby")!

  it("is the first door on the left as one comes into the hallway from the lobby", () => {
    // In the hallway's front wall, with the closet beyond it
    expect(toCloset.facing).toBe("north")
    const southOfHallway = Math.max(
      ...hallway.floors.map(({ y, height }) => y + height),
    )
    expect(closet.floors[0].y - southOfHallway).toBe(TILE)
    // No other door is between it and the lobby's.
    const between = hallway.doors.filter(
      (door) => door.x > toCloset.x && door !== toLobby,
    )
    expect(between).toEqual([])
    // Far enough from it that a press by the lobby door never opens it
    const arrived = hallway.markers["lobby-door"]
    expect(isInReach(arrived, toCloset, CONFIG)).toBe(false)
    for (const door of hallway.doors.filter((door) => door !== toCloset)) {
      const name = `${door.to.room} from the closet's door`
      const before = hallway.markers["supply-closet-door"]
      expect(isInReach(before, door, CONFIG), name).toBe(false)
    }
  })

  it("is smaller than the manager's room", () => {
    const manager = innWorld.rooms["manager-room"]
    expect(sizeOf(closet)).toBeLessThan(sizeOf(manager))
  })

  it("is no guest room, and has no work, key or can of rubbish", () => {
    expect(Object.keys(innWorld.guestRooms)).not.toContain("supply-closet")
    expect(closet.fixtures).toEqual([])
    expect(closet.bin).toBeUndefined()
  })

  it("has shelves of linens and of towels, a washer and a dryer against its back wall", () => {
    const pieces = closet.furniture.filter(({ kind }) => kind !== "can")
    expect(pieces.map(({ kind }) => kind).sort()).toEqual([
      ...["dryer", "linens", "towels", "washer"],
    ])
    for (const { y } of pieces) expect(y).toBe(closet.floors[0].y)
    // Each is in reach of somewhere one can stand.
    const { x, y } = closet.markers.entrance
    for (const piece of pieces) {
      const inFront = {
        x: piece.x + piece.width / 2,
        y: piece.y + piece.height + CONFIG.playerHalfSize + 1,
      }
      expect(isStuck(inFront, closet, CONFIG), piece.kind).toBe(false)
      expect(isInReach(inFront, piece, CONFIG), piece.kind).toBe(true)
    }
    expect(roomAt(innWorld, { x, y })).toBe("supply-closet")
  })

  it("has the washer and the dryer side by side, and the toiletries on the wall over them", () => {
    const [washer, dryer] = (["washer", "dryer"] as const).map((kind) =>
      closet.furniture.find((piece) => piece.kind === kind)!,
    )
    expect(washer.x + washer.width).toBe(dryer.x)
    const shelf = closet.scenery.hanging.find(
      ({ kind }) => kind === "toiletries",
    )!
    expect(shelf.x - shelf.width / 2).toBeGreaterThanOrEqual(washer.x)
    expect(shelf.x + shelf.width / 2).toBeLessThanOrEqual(dryer.x + dryer.width)
  })

  /** Every place on its floor that one can walk to from its door. */
  const placesIn = (step = TILE / 8) => {
    const seen = new Map<string, Place>()
    const next: Place[] = [closet.markers.entrance]
    for (let at = next.pop(); at; at = next.pop()) {
      const { x, y } = at
      if (seen.has(`${x}, ${y}`) || isStuck(at, closet, CONFIG)) continue
      seen.set(`${x}, ${y}`, at)
      next.push({ x: x + step, y }, { x: x - step, y })
      next.push({ x, y: y + step }, { x, y: y - step })
    }
    return [...seen.values()]
  }

  it("has the only can for bags, on its floor", () => {
    const all = Object.entries(innWorld.rooms).flatMap(([map, { can }]) =>
      can ? [map] : [],
    )
    expect(all).toEqual(["supply-closet"])
    const can = closet.can!
    expect(closet.furniture).toContainEqual({ ...can, kind: "can" })
    const { x, y, width, height } = can
    for (const at of [can, { x: x + width, y: y + height }])
      expect(closet.floors.some((floor) => isWithin(at, floor))).toBe(true)
    const others = closet.furniture.filter(({ kind }) => kind !== "can")
    for (const other of [...others, ...closet.scenery.rugs])
      expect(isOverlapping(can, other), JSON.stringify(other)).toBe(false)
  })

  // A press a moment after the dryer is loaded would take out the bags instead.
  it("has the can where one walks up to it, never in reach together with a machine, a shelf or the door", () => {
    const places = placesIn()
    const can = closet.can!
    const others = closet.furniture.filter(({ kind }) => kind !== "can")
    const byCan = places.filter((at) => isInReach(at, can, CONFIG))
    // From where they walk straight up to it, and more
    expect(byCan.length).toBeGreaterThan(10)
    for (const thing of [...others, closet.doors[0]]) {
      expect(places.some((at) => isInReach(at, thing, CONFIG))).toBe(true)
      expect(byCan.filter((at) => isInReach(at, thing, CONFIG))).toEqual([])
    }
    // It is in the way of none of the shelves, nor of the machines.
    for (const { x, y, width, height } of others) {
      const line = y + height + CONFIG.playerHalfSize
      const before = places.filter(
        (at) => at.x >= x && at.x <= x + width && at.y - line < TILE / 4,
      )
      expect(before).not.toEqual([])
    }
  })
})

describe("room 5", () => {
  const { hallway } = innWorld.rooms
  // As wide as its plot
  const three = largeInn.rooms["room-5"]
  const doorTo = (map: string) =>
    hallway.doors.find(({ to }) => to.room === map)!

  it("is west of room 3, past the end of the hallway as it was", () => {
    const one = innWorld.rooms["room-3"]
    expect(three.x + three.width - TILE).toBe(one.x)
    expect(three.y).toBe(one.y)
    expect(doorTo("room-5").x).toBeLessThan(doorTo("room-3").x)
    // The hallway reaches to its far wall, with the window at the end.
    expect(hallway.x).toBe(three.x)
  })

  it("has no corner of the inn at a negative x or y", () => {
    for (const [name, room] of Object.entries(innWorld.rooms)) {
      expect(Math.min(room.x, room.y), name).toBeGreaterThanOrEqual(0)
    }
  })

  it("has its door out of reach of every other door in the hallway", () => {
    const before = hallway.markers["room-5-door"]
    for (const door of hallway.doors.filter(
      (door) => door !== doorTo("room-5"),
    ))
      expect(isInReach(before, door, CONFIG), door.to.room).toBe(false)
  })

  it("has a cabinet to the right of its door in the hallway", () => {
    const door = doorTo("room-5")
    const cabinets = hallway.furniture.filter(({ kind }) => kind === "cabinet")
    const next = cabinets.find(
      ({ x, y }) => x > door.x + door.width && y === door.y,
    )!
    expect(next).toBeDefined()
    // Before the next door along
    expect(next.x).toBeLessThan(doorTo("room-3").x)
  })

  it("has lamps and pictures all along the hallway's back wall", () => {
    const [floor] = hallway.floors
    const atBack = ({ facing }: OnWall) => facing === "south"
    const lamps = hallway.lamps.filter(atBack).map(({ x }) => x)
    const hanging = hallway.scenery.hanging.filter(atBack).map(({ x }) => x)
    const doors = hallway.doors
      .filter(({ facing }) => facing === undefined)
      .flatMap(({ x, width }) => [x, x + width])
    const all = [floor.x, ...lamps, ...hanging, ...doors, floor.x + floor.width]
    const inOrder = all.toSorted((one, other) => one - other)
    for (let i = 1; i < inOrder.length; i += 1) {
      const name = `from ${inOrder[i - 1] / TILE}`
      expect(inOrder[i] - inOrder[i - 1], name).toBeLessThanOrEqual(4 * TILE)
    }
    // A lamp at least every 7 tiles
    const lit = [floor.x, ...lamps, floor.x + floor.width].toSorted(
      (one, other) => one - other,
    )
    for (let i = 1; i < lit.length; i += 1) {
      expect(lit[i] - lit[i - 1]).toBeLessThan(7 * TILE)
    }
  })
})

describe("rooms 2 and 4", () => {
  const { hallway } = innWorld.rooms
  const closet = innWorld.rooms["supply-closet"]
  // As wide as their plots
  const four = largeInn.rooms["room-2"]
  const five = largeInn.rooms["room-4"]
  const doorTo = (map: string) =>
    hallway.doors.find(({ to }) => to.room === map)!
  const westOf = ({ floors }: RoomMap) => Math.min(...floors.map(({ x }) => x))
  const eastOf = ({ floors }: RoomMap) =>
    Math.max(...floors.map(({ x, width }) => x + width))

  it("are in front of the hallway, west of the closet: room 2 next to it, and room 4 past it", () => {
    expect(SOUTH_ROOMS).toEqual(["room-2", "room-4"])
    // Each shares a wall with the next, bathrooms on their left
    const fourBath = innWorld.rooms["room-2-bathroom"]
    const fiveBath = innWorld.rooms["room-4-bathroom"]
    expect(westOf(closet) - eastOf(four)).toBe(TILE)
    expect(westOf(four) - eastOf(fourBath)).toBe(TILE)
    expect(westOf(fourBath) - eastOf(five)).toBe(TILE)
    expect(westOf(five) - eastOf(fiveBath)).toBe(TILE)
    // Inside the hallway's ends
    expect(westOf(fiveBath)).toBeGreaterThan(westOf(hallway))
    // Their bathrooms are in front of the hallway too, and none of their walls
    // stands on its floor.
    for (const map of ["room-2", "room-4"]) {
      const bath = innWorld.rooms[`${map}-bathroom`]
      expect(Math.min(...bath.floors.map(({ y }) => y))).toBeGreaterThan(
        southOfHallway,
      )
      for (const wall of [...bath.walls, ...innWorld.rooms[map].walls])
        expect(wall.y, map).toBeGreaterThanOrEqual(southOfHallway)
    }
  })

  it.each(["room-2", "room-4"])(
    "has the door of %s in the hallway's front wall, out of reach of every other door",
    (map) => {
      expect(doorTo(map).facing).toBe("north")
      const before = hallway.markers[`${map}-door`]
      for (const door of hallway.doors.filter((door) => door !== doorTo(map)))
        expect(isInReach(before, door, CONFIG), door.to.room).toBe(false)
      // From inside, it is in the back wall.
      const back = innWorld.rooms[map].doors.find(
        ({ to }) => to.room === "hallway",
      )!
      expect(back.facing ?? "south").toBe("south")
    },
  )

  it.each(["room-2", "room-4"])(
    "has pictures on the back wall of %s, and no window or curtains",
    (map) => {
      const room = innWorld.rooms[map]
      expect(room.windows).toEqual([])
      const kinds = room.scenery.hanging.map(({ kind }) => kind)
      expect(kinds).not.toContain("curtains")
      expect(kinds).not.toContain("valance")
      const [floor] = room.floors
      const pictures = room.scenery.hanging.filter(
        ({ facing, y }) => facing === "south" && y === floor.y,
      )
      expect(pictures.length).toBeGreaterThanOrEqual(3)
      // One over the bed, where the window is in the rooms behind the hallway
      const [bed] = room.fixtures
      const overBed = pictures.filter(
        ({ x }) => x > bed.x && x < bed.x + bed.width,
      )
      expect(overBed).toHaveLength(1)
    },
  )
})

describe("the guest bathrooms", () => {
  it.each(Object.entries(innWorld.guestRooms))(
    "have a towel rail for %s, standing in its own bathroom, in reach from its doorway",
    (map, { bathroom }) => {
      const { doors, rail, furniture } = innWorld.rooms[bathroom!]
      expect(doors.map(({ to }) => to.room)).toEqual([map])
      expect(furniture).toContainEqual({ ...rail!, kind: "rail" })
      // In the doorway, at the end by the rail, on the bathroom's half of it
      const { doorway } = innWorld.rooms[map].doors.find(
        ({ to }) => to.room === bathroom,
      )!
      const inDoorway = {
        x: doorway!.x + doorway!.width / 2 - 1,
        y: doorway!.y + CONFIG.playerHalfSize,
      }
      expect(roomAt(innWorld, inDoorway)).toBe(bathroom)
      expect(isInReach(inDoorway, rail!, CONFIG)).toBe(true)
    },
  )
})

describe("what a press does behind the desk", () => {
  const { lobby } = innWorld.rooms
  // On a quiet night, with every key on the rack
  const started = createGame(quietInn, { seed: 1, players: ["ann"] })
  const [guest] = started.guests
  /** The lobby's top left corner, in tiles. */
  const corner = { x: lobby.x / TILE, y: lobby.y / TILE }
  /** At so many tiles across the inn. */
  const tapAt = (
    x: number,
    y: number,
    change: Partial<GameState> = {},
    others: readonly Player[] = [],
  ) => {
    const place = { x: x * TILE, y: y * TILE }
    expect(isStuck(place, lobby, CONFIG)).toBe(false)
    const ann = { id: "ann", place }
    const state = { ...started, ...change, players: [ann, ...others] }
    return interactionsOf(quietInn, state, ann, CONFIG).tap
  }
  const desk = lobby.furniture.find(({ kind }) => kind === "desk")!
  const [x, y] = [innWorld.desk.x / TILE, innWorld.desk.y / TILE]
  const atDesk = desk.y / TILE - 0.55
  const byWall = lobby.floors[0].y / TILE + 0.55
  const talk = { kind: "talk", guest: guest.id }
  const out = lobby.markers["manager-room-door"]

  it("is to talk to who waits, right from where the manager comes out", () => {
    expect(tapAt(out.x / TILE, out.y / TILE)).toEqual(talk)
  })

  it("is to talk all along the desk and in the middle behind it", () => {
    const end = (desk.x + desk.width) / TILE
    for (let at = desk.x / TILE + 0.55; at < end; at += 0.25) {
      for (let down = byWall + 0.6; down <= atDesk; down += 0.1) {
        expect(tapAt(at, down), `${at}, ${down}`).toEqual(talk)
      }
    }
  })

  it("is to take a key only right at its hook", () => {
    for (const [room, { keySlot }] of Object.entries(innWorld.guestRooms)) {
      const middle = (keySlot.x + keySlot.width / 2) / TILE
      const key = { kind: "takeKey", room }
      expect(tapAt(middle, byWall)).toEqual(key)
      expect(tapAt(middle, byWall + 0.3)).toEqual(key)
      // With a key in hand it gives that, from a step or two away.
      const keys = { ...started.keys, [room]: { kind: "player", id: "ann" } }
      expect(tapAt(middle, byWall, { keys } as never)).toEqual({
        ...{ kind: "returnKey", room },
      })
      expect(tapAt(middle, byWall + 0.6, { keys } as never)).toEqual(talk)
    }
  })

  it("is to open the door home right at the manager's door, and nowhere else", () => {
    const home = lobby.doors.find(({ to }) => to.room === "manager-room")!
    const middle = (home.x + home.width / 2) / TILE
    for (const aside of [-0.5, 0, 0.5]) {
      expect(tapAt(middle + aside, byWall)).toEqual({
        ...{ kind: "door", door: "lobby/manager-room", opens: true },
      })
    }
  })

  it("is nothing else off the wall, with or without a guest to talk to", () => {
    const talking = { guest: guest.id, line: "needsRoom", since: 0 } as const
    const bob = { id: "bob", place: innWorld.desk, talk: talking }
    const end = (desk.x + desk.width) / TILE
    for (let at = desk.x / TILE + 0.55; at < end; at += 0.25) {
      for (let down = byWall + 0.5; down <= atDesk; down += 0.1) {
        const name = `${at}, ${down}`
        expect(tapAt(at, down, { guests: [] }), name).toBeNull()
        expect(tapAt(at, down, {}, [bob]), name).toBeNull()
      }
    }
    // Nor from where one comes out, whoever is first to talk
    expect(tapAt(out.x / TILE, out.y / TILE, { guests: [] })).toBeNull()
    expect(tapAt(out.x / TILE, out.y / TILE, {}, [bob])).toBeNull()
  })

  it("is for the door and the keys wherever one walks up to them", () => {
    const home = lobby.doors.find(({ to }) => to.room === "manager-room")!
    const areas = [
      {
        area: home,
        tap: { kind: "door", door: "lobby/manager-room", opens: true },
      },
      ...Object.entries(innWorld.guestRooms).map(([room, { keySlot }]) => ({
        ...{ area: keySlot, tap: { kind: "takeKey", room } },
      })),
    ]
    // One who was answered, as one who wasn't would ask whoever comes by.
    const answered = started.guests.map((guest): Guest => ({
      ...guest,
      answer: "given",
    }))
    for (const guests of [answered, []]) {
      for (const { area, tap } of areas) {
        for (let share = 0; share <= 1; share += 1 / 8) {
          const from = { x: Math.round(area.x + share * area.width), y: out.y }
          const ann = { id: "ann", place: from }
          let state: GameState = { ...started, guests, players: [ann] }
          for (let i = 0; i < 20; i += 1) {
            state = tick(innWorld, state, {
              ann: { ...NO_INPUT, moveY: -1 },
            })
          }
          const [there] = state.players
          const name = `${area.x / TILE} and ${share}`
          const { tap: found } = interactionsOf(quietInn, state, there, CONFIG)
          expect(found, name).toEqual(tap)
        }
      }
    }
  })

  it("is nothing from the gap past the end of the desk", () => {
    expect(tapAt(corner.x + 9, corner.y + 6)).toBeNull()
    expect(tapAt(corner.x + 8.5, corner.y + 6)).toBeNull()
  })

  /** Plays on from where the players come out, with presses at some steps. */
  const playOut = (ids: string[], presses: Record<number, string[]>) => {
    let state: GameState = {
      ...started,
      players: ids.map((id) => ({ id, place: out })),
    }
    for (let i = 0; i < 30; i += 1) {
      const pressed = (presses[i] ?? []).map((id) => [
        id,
        { ...NO_INPUT, interactPressed: true },
      ])
      state = tick(innWorld, state, Object.fromEntries(pressed))
    }
    return state.players.map(({ place, talk }) => [
      roomAt(innWorld, place),
      talk?.line,
    ])
  }

  it("never takes home who presses once too often", () => {
    const press = { ann: { ...NO_INPUT, interactPressed: true } }
    const refuse = { ann: { ...NO_INPUT, choice: "noRoomTonight" as const } }
    const ann = { id: "ann", place: out }
    // The first guest can't be turned away.
    const guests = [anyGuestOf(started)]
    let state: GameState = { ...started, guests, players: [ann] }
    for (const inputs of [press, {}]) {
      state = tick(innWorld, state, inputs)
    }
    // The answers are there once the guest has asked.
    const { since } = state.players[0].talk!
    while (state.step < askedAt("needsRoom", since))
      state = tick(innWorld, state, {})
    state = tick(innWorld, state, refuse)
    state = heardOut(innWorld, state, "ann")
    for (const inputs of [{}, press, {}, press]) {
      state = tick(innWorld, state, inputs)
    }
    expect(state.guests).toMatchObject([{ plan: "leave" }])
    // At most she wishes them well as they go.
    const { said: _, lastKindWord: __, ...left } = state.players[0]
    void _
    void __
    expect(left).toEqual(ann)
  })

  it("never takes a friend home who is a moment too late to talk", () => {
    expect(playOut(["ann", "bob"], { 1: ["ann"], 2: ["bob"] })).toEqual([
      ["lobby", "needsRoom"],
      ["lobby", undefined],
    ])
  })

  it("is never to talk to somebody out in the lobby or the hallway", () => {
    for (const place of [
      inRoom("lobby", { x: 9 * TILE, y: 11.5 * TILE }),
      lobby.markers["hallway-door"],
      // Where the desk is in the lobby, but in the hallway
      inRoom("hallway", {
        x: innWorld.desk.x - lobby.x,
        y: innWorld.desk.y - lobby.y,
      }),
    ]) {
      expect(tapAt(x, atDesk, { guests: [{ ...guest, place }] })).toBeNull()
    }
  })

  it("is the same as ever from in front of the desk", () => {
    expect(tapAt(x, y + 0.9)).toEqual(talk)
    expect(tapAt(x, y + 1.1)).toBeNull()
    expect(tapAt(x - 1.4, y)).toEqual(talk)
  })
})

/** What something covers along its wall, from where to where. */
const spanOf = ({ x, y, facing }: OnWall, width: number) => {
  const middle = facing === "south" ? x : y
  return [middle - width / 2, middle + width / 2] as const
}
const shared = (one: readonly number[], other: readonly number[]) =>
  Math.min(one[1], other[1]) - Math.max(one[0], other[0])
const isSameWall = (one: OnWall, other: OnWall) =>
  one.facing === other.facing &&
  (one.facing === "south" ? one.y === other.y : one.x === other.x)

describe.each(SIZED_INNS)("the inn's windows and lamps with %s", (_, world) => {
  const onWalls = ({ windows, lamps }: (typeof world.rooms)[string]) => [
    ...windows.map((each) => ({ each, span: spanOf(each, each.width) })),
    ...lamps.map((each) => ({ each, span: spanOf(each, 0.3 * TILE) })),
  ]
  /** Each on a wall to the outside: none looks into another room. */
  const OUTSIDE = {
    lobby: ["south", "south", "east"],
    hallway: ["east"],
    "room-3": ["south", "south"],
    // Room 5 is on the other side of its left wall.
    "room-3-bathroom": [],
    "room-1": ["south", "south"],
    // Room 3 is on the other side of its left wall.
    "room-1-bathroom": [],
    "room-5": ["south", "south"],
    "room-5-bathroom": ["east"],
    // The hallway is behind them, and their front walls are never drawn.
    "room-2": [],
    // Room 4 is on the other side of its left wall.
    "room-2-bathroom": [],
    "room-4": [],
    "room-4-bathroom": ["east"],
    "manager-room": ["south"],
    // Between the hallway and the lobby
    "supply-closet": [],
    // Outside, with no window of its own
    street: [],
  }
  it.each(Object.entries(world.rooms))("are there in %s", (name, room) => {
    expect(room.windows.map(({ facing }) => facing)).toEqual(
      OUTSIDE[name as keyof typeof OUTSIDE],
    )
    // A bathroom or a closet is small enough for one, and the street has its
    // lamp post.
    const isSmall = name.endsWith("-bathroom") || name === "supply-closet"
    const lamps = isSmall || name === "street" ? 1 : 3
    expect(room.lamps.length).toBeGreaterThanOrEqual(lamps)
  })

  it.each(Object.entries(world.rooms))(
    "hang on a wall, beside a floor, in %s",
    (_, room) => {
      for (const { each, span } of onWalls(room)) {
        const { facing } = each
        const line = facing === "south" ? each.y : each.x
        const isBeside = room.floors.some((floor) =>
          facing === "south"
            ? floor.y === line &&
              floor.x <= span[0] &&
              floor.x + floor.width >= span[1]
            : floor.x === line &&
              floor.y <= span[0] &&
              floor.y + floor.height >= span[1],
        )
        const hasWall = room.walls.some((wall) =>
          facing === "south"
            ? wall.y + wall.height === line &&
              wall.x <= span[0] &&
              wall.x + wall.width >= span[1]
            : wall.x + wall.width === line &&
              wall.y <= span[0] &&
              wall.y + wall.height >= span[1],
        )
        expect([isBeside, hasWall], JSON.stringify(each)).toEqual([true, true])
      }
    },
  )

  it.each(Object.entries(world.rooms))(
    "keep clear of doors, keys and each other in %s",
    (map, room) => {
      const all = onWalls(room)
      const keys = Object.values(world.guestRooms)
        .map(({ keySlot }) => keySlot)
        .filter((slot) => slot.room === map)
      for (const { each, span } of all) {
        if (each.facing === "south") {
          // Lanterns stand to both sides of the front door.
          const atBack = room.doors.filter(
            (door) =>
              (door.facing ?? "south") === "south" &&
              !(room.frontDoor && door.x === room.frontDoor.x),
          )
          for (const { x, width } of [...atBack, ...keys]) {
            expect(shared(span, [x, x + width])).toBeLessThanOrEqual(0)
          }
        }
        for (const other of all) {
          if (other.each === each || other.each.facing !== each.facing) continue
          const sameWall =
            each.facing === "south"
              ? other.each.y === each.y
              : other.each.x === each.x
          if (sameWall) expect(shared(span, other.span)).toBeLessThan(0)
        }
      }
    },
  )

  it("stand by both sides of every bed", () => {
    for (const { lamps, fixtures } of Object.values(world.rooms)) {
      for (const bed of fixtures.filter(({ type }) => type === "bed")) {
        const beside = lamps.filter(({ kind }) => kind === "bedside")
        expect(beside.map(({ y }) => y)).toEqual([bed.y, bed.y])
        const [left, right] = beside.map(({ x }) => x).sort((a, b) => a - b)
        expect(bed.x - left).toBeGreaterThan(0)
        expect(bed.x - left).toBeLessThan(TILE)
        expect(right - bed.x - bed.width).toBeGreaterThan(0)
        expect(right - bed.x - bed.width).toBeLessThan(TILE)
      }
    }
  })
})

describe.each(SIZED_INNS)("the inn's scenery with %s", (_, world) => {
  const rooms = Object.entries(world.rooms)
  const isIn = (inner: Rect, outer: Rect) =>
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  const overlap = (one: Rect, other: Rect) =>
    shared([one.x, one.x + one.width], [other.x, other.x + other.width]) > 0 &&
    shared([one.y, one.y + one.height], [other.y, other.y + other.height]) > 0

  /** Everywhere a thing may lie on the floor of its room: at first, and later. */
  const placesOf = ({ x, y, width, height, landsAt = [] }: Litter): Rect[] =>
    [{ x, y }, ...landsAt].map((at) => ({ x: at.x, y: at.y, width, height }))

  /** What bodies can cover, an eighth of a tile apart, from where doors lead. */
  const bodiesIn = (room: RoomMap): Rect[] => {
    const step = TILE / 8
    const half = CONFIG.playerHalfSize
    const seen = new Map<string, Rect>()
    const next = Object.values(room.markers)
    for (let at = next.pop(); at; at = next.pop()) {
      const { x, y } = at
      if (seen.has(`${x}, ${y}`) || isStuck(at, room, CONFIG)) continue
      const body = { x: x - half, y: y - half, width: 2 * half }
      seen.set(`${x}, ${y}`, { ...body, height: 2 * half })
      next.push({ x: x + step, y }, { x: x - step, y })
      next.push({ x, y: y + step }, { x, y: y - step })
    }
    return [...seen.values()]
  }

  it.each(rooms)("is there in %s", (map, { scenery }) => {
    for (const [list, all] of Object.entries(scenery)) {
      // A bathroom has nothing to put things on.
      if (list === "onTop" && map.endsWith("-bathroom")) continue
      // Outside, nothing hangs on the low walls, nor stands on anything.
      if (map === "street" && (list === "onTop" || list === "hanging")) continue
      // A closet is all shelves, with what it holds drawn on them.
      if (map === "supply-closet" && list === "standing") continue
      if (map === "supply-closet" && list === "onTop") continue
      expect(all.length, list).toBeGreaterThan(0)
    }
  })

  it.each(rooms)("lies and stands on the floor of %s", (_, room) => {
    const { rugs, standing } = room.scenery
    for (const piece of [...rugs, ...standing]) {
      const name = JSON.stringify(piece)
      expect(
        room.floors.some((floor) => isIn(piece, floor)),
        name,
      ).toBe(true)
      for (const solid of [...room.furniture, ...room.fixtures]) {
        // A bed stands on the edge of its rug, and nothing else does.
        if ("type" in solid && solid.type === "bed") continue
        // The low table of a waiting area stands in the middle of one.
        if ("kind" in solid && solid.kind === "table") continue
        expect(overlap(piece, solid), name).toBe(false)
      }
    }
  })

  it.each(Object.keys(world.guestRooms))(
    "has all that can lie on the floor of %s lie in the open, away from its doors",
    (map) => {
      const room = world.rooms[map]
      const { litter, furniture, fixtures, doors, scenery } = room
      const bodies = bodiesIn(room)
      const { x, y } = world.guestRooms[map].guestDestination
      const size = CONFIG.guestSize
      // What they can be reached by
      const guest = {
        ...{ x: x - size / 2, y: y - size, width: size, height: size },
      }
      expect(litter.length).toBeGreaterThan(0)
      litter.forEach((thing, index) => {
        const places = placesOf(thing)
        const others = [
          ...[...furniture, ...fixtures, ...doors, ...scenery.standing],
          ...litter.slice(index + 1).flatMap(placesOf),
        ]
        for (const place of places) {
          const name = `${thing.id} at ${JSON.stringify(place)}`
          expect(
            room.floors.some((floor) => isIn(place, floor)),
            name,
          ).toBe(true)
          // Small things share places, and only one is ever left in each.
          const isShared = ({ x, y }: Rect) => x === place.x && y === place.y
          for (const other of others.filter((other) => !isShared(other)))
            expect(
              overlap(place, other),
              `${name} and ${JSON.stringify(other)}`,
            ).toBe(false)
          // All of it can be walked over, so nothing stands around it.
          const spots = bodies.map(({ x, y, width, height }) => ({
            ...{ x: x + width / 2, y: y + height / 2 },
          }))
          expect(
            spots.some((spot) => isWithin(spot, place)),
            name,
          ).toBe(true)
          // Someone a moment after their friend would go out of the door instead,
          // or start to talk to the guest who lives there.
          for (const spot of spots.filter((spot) =>
            isInReach(spot, place, CONFIG),
          ))
            for (const other of [...doors, guest])
              expect(isInReach(spot, other, CONFIG), name).toBe(false)
        }
      })
    },
  )

  it.each(Object.keys(world.guestRooms))(
    "has nothing land where the guest of %s walks",
    (map) => {
      const room = world.rooms[map]
      const { interiorEntrance, guestDestination, atDesk } =
        world.guestRooms[map]
      const { doors } = createGame(world, { seed: 1, players: [] })
      const from = [interiorEntrance, guestDestination, atDesk!]
      const spots = [
        ...from,
        ...from.map(
          (each) => wayToBed(world, doors, map, each, CONFIG)!.beside,
        ),
      ]
      // As wide as their feet are apart
      const half = TILE / 4
      for (const { id, width, height, landsAt = [] } of room.litter) {
        expect(landsAt.length, id).toBeGreaterThan(1)
        for (const { x, y } of landsAt) {
          const place = { x, y, width, height }
          for (const one of spots)
            for (const other of spots)
              for (let share = 0; share <= 1; share += 1 / 64) {
                const feet = {
                  x: one.x + share * (other.x - one.x) - half,
                  y: one.y + share * (other.y - one.y) - half,
                  ...{ width: 2 * half, height: 2 * half },
                }
                expect(overlap(feet, place), `${id} at ${x}, ${y}`).toBe(false)
              }
        }
      }
    },
  )

  it.each(Object.keys(world.guestRooms))(
    "has a bin in the bedroom of %s, in the open and away from its door",
    (map) => {
      const room = world.rooms[map]
      const { bin, doors, litter, scenery } = room
      expect(bin).toBeDefined()
      const bedroom = room.floors.filter(({ kind }) => kind === "bedroom")
      expect(bedroom.some((floor) => isIn(bin!, floor))).toBe(true)
      const lying = litter.flatMap(placesOf)
      for (const other of [...lying, ...scenery.standing, ...doors]) {
        expect(overlap(bin!, other), JSON.stringify(other)).toBe(false)
      }
      const { x, y } = world.guestRooms[map].guestDestination
      const size = CONFIG.guestSize
      const guest = { x: x - size / 2, y: y - size, width: size, height: size }
      const spots = bodiesIn(room)
        .map(({ x, y, width, height }) => ({
          ...{ x: x + width / 2, y: y + height / 2 },
        }))
        .filter((spot) => isInReach(spot, bin!, CONFIG))
      // Someone can walk up to it, and never opens the door or talks to the
      // guest who lives there instead.
      expect(spots.length).toBeGreaterThan(0)
      for (const spot of spots)
        for (const other of [...doors, guest])
          expect(isInReach(spot, other, CONFIG)).toBe(false)
    },
  )

  describe.each(Object.keys(world.guestRooms))("the desk of %s", (map) => {
    const room = world.rooms[map]
    const { interiorEntrance, guestDestination, atDesk } = world.guestRooms[map]
    const desks = room.furniture.filter(({ kind }) => kind === "writing-desk")
    const chairs = room.furniture.filter(({ kind }) => kind === "desk-chair")
    const isAt = (one: Point, other: Point) =>
      one.x === other.x && one.y === other.y
    /** Where a player can get to on foot from the door to the hallway. */
    const walkable = () => {
      const from = { ...room, markers: { entrance: interiorEntrance } }
      return bodiesIn(from).map(({ x, y }) => ({
        x: x + CONFIG.playerHalfSize,
        y: y + CONFIG.playerHalfSize,
      }))
    }

    it("has a chair drawn up to it, both in the bedroom and in nothing's way", () => {
      expect([desks.length, chairs.length]).toEqual([1, 1])
      const [[desk], [chair]] = [desks, chairs]
      // To its right, where the camera sees who sits there
      expect(chair.x).toBe(desk.x + desk.width)
      expect(chair.y).toBeGreaterThanOrEqual(desk.y)
      expect(chair.y + chair.height).toBeLessThanOrEqual(desk.y + desk.height)
      for (const piece of [desk, chair]) {
        expect(room.floors.some((floor) => isIn(piece, floor))).toBe(true)
        const others = [
          ...[...room.furniture, ...room.fixtures, ...room.doors],
          ...[...room.litter.flatMap(placesOf), ...room.scenery.standing],
        ].filter((other) => other !== piece)
        for (const other of others)
          expect(overlap(piece, other), JSON.stringify(other)).toBe(false)
      }
    })

    it("has a spot right beside the chair, to sit down from", () => {
      expect(atDesk).toBeDefined()
      const [chair] = chairs
      const gap = atDesk!.x - CONFIG.playerHalfSize - (chair.x + chair.width)
      expect(gap).toBeGreaterThan(0)
      expect(gap).toBeLessThan(TILE / 3)
      expect(atDesk!.y).toBeGreaterThan(chair.y)
      expect(atDesk!.y).toBeLessThan(chair.y + chair.height)
      const isNear = walkable().some(
        ({ x, y }) =>
          Math.max(Math.abs(x - atDesk!.x), Math.abs(y - atDesk!.y)) <=
          TILE / 8,
      )
      expect(isNear).toBe(true)
    })

    it("is, like all else, off the straight ways of guests between the door, their spot, the bathroom, the bed and it", () => {
      const doors = { ...createGame(world, { seed: 1, players: [] }).doors }
      const beside = [interiorEntrance, atDesk!].map(
        (from) => wayToBed(world, doors, map, from, CONFIG)!.beside,
      )
      const toBathroom = room.markers["bathroom-door"]
      const spots = [
        ...[interiorEntrance, guestDestination, toBathroom, atDesk!],
        ...beside,
      ]
      for (const from of spots) {
        for (const to of spots) {
          if (isAt(from, to)) continue
          for (let share = 0; share <= 1; share += 1 / 64) {
            const at = {
              x: from.x + share * (to.x - from.x),
              y: from.y + share * (to.y - from.y),
            }
            const way = `${JSON.stringify(from)} to ${JSON.stringify(to)}`
            expect(isStuck(at, room, CONFIG), way).toBe(false)
          }
        }
      }
    })

    it("leaves every job in reach, and no pocket for anyone to be stuck in", () => {
      const spots = walkable()
      const known = new Set(spots.map(({ x, y }) => `${x}, ${y}`))
      for (const job of [
        ...[...room.fixtures, ...room.litter.flatMap(placesOf)],
        room.bin!,
      ])
        expect(
          spots.some((spot) => isInReach(spot, job, CONFIG)),
          JSON.stringify(job),
        ).toBe(true)
      const [floor] = room.floors
      const step = TILE / 8
      // The same grid of spots as theirs
      const start = (from: number, by: number) => by + ((from - by) % step)
      for (
        let x = start(interiorEntrance.x, floor.x);
        x < floor.x + floor.width;
        x += step
      )
        for (
          let y = start(interiorEntrance.y, floor.y);
          y < floor.y + floor.height;
          y += step
        )
          if (!isStuck({ x, y }, room, CONFIG))
            expect(known.has(`${x}, ${y}`), `${x}, ${y}`).toBe(true)
    })
  })

  it.each(rooms)("stands only where nobody can walk in %s", (_, room) => {
    const bodies = bodiesIn(room)
    expect(bodies.length).toBeGreaterThan(50)
    const { standing } = room.scenery
    standing.forEach((piece, index) => {
      const name = JSON.stringify(piece)
      expect(
        bodies.some((body) => overlap(piece, body)),
        name,
      ).toBe(false)
      for (const other of standing.slice(index + 1)) {
        expect(overlap(piece, other), name).toBe(false)
      }
      for (const door of room.doors) {
        expect(overlap(piece, door), name).toBe(false)
      }
    })
  })

  it.each(rooms)(
    "hangs on free stretches of the walls of %s",
    (map, { y: top, scenery, floors, doors, lamps, windows }) => {
      /** To each side of a door, for its frame. */
      const frame = 0.2 * TILE
      const ofDoors = doors.map(({ x, y, width }) => ({
        ...({ x: x + width / 2, y, facing: "south" } as const),
        width: 1.3 * TILE + 2 * frame,
      }))
      const keys = Object.values(world.guestRooms)
        .map(({ keySlot }) => keySlot)
        .filter((slot) => slot.room === map)
      const ofKeys = keys.map(({ x, width }) => ({
        ...({ x: x + width / 2, y: top + 6 * TILE, facing: "south" } as const),
        width: 1.2 * TILE,
      }))
      const taken = [
        ...[...ofDoors, ...ofKeys],
        ...lamps.map((lamp) => ({ ...lamp, width: 0.2 * TILE })),
      ]
      scenery.hanging.forEach((piece, index) => {
        const name = JSON.stringify(piece)
        const span = spanOf(piece, piece.width)
        const [line, along] = piece.facing === "south" ? "yx" : "xy"
        expect(
          floors.some((floor) => {
            const start = floor[along as "x"]
            const end = start + (along === "x" ? floor.width : floor.height)
            const isBeside = floor[line as "x"] === piece[line as "x"]
            return isBeside && start <= span[0] && end >= span[1]
          }),
          name,
        ).toBe(true)
        // Curtains belong to a window, and go to both sides of it.
        const isAtWindow = ["curtains", "valance"].includes(piece.kind)
        if (isAtWindow) {
          const ofThis = windows.filter(
            ({ x, y, width }) =>
              x === piece.x && y === piece.y && width < piece.width,
          )
          expect(ofThis, name).toHaveLength(1)
        }
        const others = [
          ...[...taken, ...scenery.hanging.slice(index + 1)],
          ...(isAtWindow ? [] : windows),
        ]
        for (const other of others) {
          if (!isSameWall(piece, other)) continue
          const both = shared(span, spanOf(other, other.width))
          expect(both, `${name} and ${JSON.stringify(other)}`).toBeLessThan(0)
        }
      })
    },
  )

  it.each(rooms)("stands on furniture of %s", (_, room) => {
    const { onTop, standing } = room.scenery
    for (const { x, y, kind } of onTop) {
      const under = [...room.furniture, ...standing].filter((piece) =>
        isIn({ x, y, width: 0, height: 0 }, piece),
      )
      expect(under, kind).toHaveLength(1)
    }
  })
})

describe("a new game's guest rooms", () => {
  const bedOf = (room: RoomMap) =>
    room.fixtures.find(({ type }) => type === "bed")!

  it("have the same things each, on the floor in room 5 only", () => {
    const { litter } = createGame(innWorld, { seed: 1, players: [] })
    for (const map of Object.keys(innWorld.guestRooms)) {
      const things = innWorld.rooms[map].litter
      const kinds = things.map(({ kind }) => kind)
      expect(new Set(kinds).size).toBe(kinds.length)
      expect(kinds).toEqual(
        innWorld.rooms["room-1"].litter.map(({ kind }) => kind),
      )
      const lying = things.filter(({ id }) => litter[id].kind === "floor")
      expect(lying.map(({ kind }) => kind)).toEqual(
        map === "room-5" ? expect.arrayContaining(["towels", "pillow"]) : [],
      )
      for (const { id, x, y, landsAt = [] } of lying)
        expect(
          [{ x, y }, ...landsAt].map((at) => ({ kind: "floor", ...at })),
          id,
        ).toContainEqual(litter[id])
    }
  })

  it("have an unmade bed in room 5 only", () => {
    const beds = Object.keys(innWorld.guestRooms).map((map) => [
      map,
      bedOf(innWorld.rooms[map]).startsDone,
    ])
    expect(beds).toEqual([
      ...[
        ["room-1", true],
        ["room-2", true],
        ["room-3", true],
      ],
      ...[
        ["room-4", true],
        ["room-5", false],
      ],
    ])
  })

  // Until bags come, room 5's has room for the bottle and the tray both.
  it("have an empty bin in every room but room 5, and one with something in it there", () => {
    const { "room-5": two } = innWorld.rooms
    for (const map of Object.keys(innWorld.guestRooms).filter(
      (map) => map !== "room-5",
    ))
      expect(innWorld.rooms[map].bin?.startsWith, map).toBe(0)
    expect(two.bin?.startsWith).toBe(1)
    expect(CONFIG.binHolds - two.bin!.startsWith).toBe(2)
  })
})

// Where all is in the rooms at their full size
describe("the inn's layout", () => {
  /** The whole tiles that something stands on, also where it covers only part of one. */
  const onTiles = ({ x, y, width, height }: Rect): Rect => {
    const [left, top] = [x, y].map((from) => Math.floor(from / TILE) * TILE)
    const [right, bottom] = [x + width, y + height].map(
      (to) => Math.ceil(to / TILE) * TILE,
    )
    return { x: left, y: top, width: right - left, height: bottom - top }
  }
  /** Every tile the walls cover. They must all lie on whole tiles. */
  const tilesOf = (walls: readonly Rect[]) => {
    const tiles = new Set<string>()
    for (const wall of walls) {
      const [left, top, width, height] = [
        wall.x,
        wall.y,
        wall.width,
        wall.height,
      ].map((value) => value / 3200)
      expect([left, top, width, height].every(Number.isInteger)).toBe(true)
      for (let x = left; x < left + width; x += 1) {
        for (let y = top; y < top + height; y += 1) tiles.add(`${x},${y}`)
      }
    }
    return [...tiles].sort()
  }

  // The walls and furniture, a character to a tile
  const GUEST_ROOM = [
    "..................",
    "..................",
    "..................",
    "..................",
    "......############",
    "##################",
    "##################",
    "#######...###...##",
    "#.#.####.........#",
    "##..##...........#",
    "##...#...........#",
    "#....#..........##",
    "######...........#",
    ".....#.........#.#",
    ".....##..........#",
    "......###########.",
  ]

  it.each(NORTH_ROOMS)(
    "is that of a guest room in %s, behind the hallway",
    (map) => {
      const room = largeInn.rooms[map]
      const bathroom = largeInn.rooms[`${map}-bathroom`]
      const { width, height, doors, fixtures } = room
      expect([width, height]).toEqual([18 * 3200, 16 * 3200])
      const [walls, furniture] = [
        [...room.walls, ...bathroom.walls],
        [...room.furniture, ...bathroom.furniture],
      ]
      const [left, top] = [room.x / 3200, room.y / 3200]
      const blocked = GUEST_ROOM.flatMap((row, y) =>
        [...row].flatMap((tile, x) =>
          tile === "#" ? `${left + x},${top + y}` : [],
        ),
      )
      expect(tilesOf([...walls, ...furniture.map(onTiles)])).toEqual(
        blocked.sort(),
      )
      expect(doors).toEqual([
        {
          // In the front wall, to the hallway
          ...inRoom(map, { x: 25600, y: 44800 }),
          ...{ width: 6400, height: 3200, facing: "north" },
          to: { room: "hallway", marker: `${map}-door` },
          id: `hallway/${map}`,
          // Through the front wall, where the hallway's door meets it
          doorway: {
            ...inRoom(map, { x: 25600, y: 48000 }),
            ...{ width: 6400, height: 3200 },
          },
        },
        {
          // In the left wall, to the bathroom
          ...inRoom(map, { x: 19200, y: 32000 }),
          ...{ width: 3200, height: 6400, facing: "east" },
          to: { room: `${map}-bathroom`, marker: "entrance" },
          id: `${map}/${map}-bathroom`,
          doorway: {
            ...inRoom(map, { x: 16000, y: 32000 }),
            ...{ width: 3200, height: 6400 },
          },
        },
      ])
      expect(bathroom.doors).toEqual([
        {
          ...inRoom(map, { x: 12800, y: 32000 }),
          ...{ width: 3200, height: 6400, facing: "west" },
          to: { room: map, marker: "bathroom-door" },
          id: `${map}/${map}-bathroom`,
          doorway: doors[1].doorway,
        },
      ])
      expect(fixtures).toMatchObject([
        {
          ...inRoom(map, { x: 41600, y: 22400 }),
          ...{ width: 6400, height: 6400, type: "bed" },
        },
      ])
    },
  )

  // The same, with the door in the back wall: rows from the bedroom's back
  // wall, which is the hallway's front wall
  const SOUTH_GUEST_ROOM = [
    "##################",
    "######....###...##",
    "######...........#",
    "#.#.##...........#",
    "##..##...........#",
    "##...#..........##",
    "#....#...........#",
    "#######........#.#",
    ".....###...#.....#",
    ".....#############",
  ]

  it.each(SOUTH_ROOMS)(
    "is that of a guest room in %s, in front of the hallway",
    (map) => {
      const room = largeInn.rooms[map]
      const bathroom = largeInn.rooms[`${map}-bathroom`]
      const { width, doors, fixtures } = room
      expect(width).toEqual(18 * TILE)
      const [walls, furniture] = [
        [...room.walls, ...bathroom.walls],
        [...room.furniture, ...bathroom.furniture],
      ]
      const [left, top] = [room.x / TILE, room.y / TILE]
      const blocked = SOUTH_GUEST_ROOM.flatMap((row, y) =>
        [...row].flatMap((tile, x) =>
          tile === "#" ? `${left + x},${top + y}` : [],
        ),
      )
      expect(tilesOf([...walls, ...furniture.map(onTiles)])).toEqual(
        blocked.sort(),
      )
      /** So many tiles from the bedroom's corner */
      const at = (x: number, y: number, width: number, height: number) => ({
        ...inRoom(map, { x: x * TILE, y: y * TILE }),
        ...{ width: width * TILE, height: height * TILE },
      })
      expect(doors).toEqual([
        {
          // In the back wall, to the hallway, at its left end
          ...at(7, 1, 2, 1),
          to: { room: "hallway", marker: `${map}-door` },
          id: `hallway/${map}`,
          // Through the back wall, where the hallway's door meets it
          doorway: at(7, 0, 2, 1),
        },
        {
          // In the left wall, to the bathroom
          ...{ ...at(6, 5, 1, 2), facing: "east" },
          to: { room: `${map}-bathroom`, marker: "entrance" },
          id: `${map}/${map}-bathroom`,
          doorway: at(5, 5, 1, 2),
        },
      ])
      expect(bathroom.doors).toEqual([
        {
          ...{ ...at(4, 5, 1, 2), facing: "west" },
          to: { room: map, marker: "bathroom-door" },
          id: `${map}/${map}-bathroom`,
          doorway: doors[1].doorway,
        },
      ])
      // Against the back wall
      expect(fixtures).toMatchObject([{ ...at(13, 1, 2, 2), type: "bed" }])
    },
  )

  it("has nothing but furniture and fixtures standing on its floors", () => {
    for (const { walls, furniture, fixtures, floors, markers } of Object.values(
      innWorld.rooms,
    )) {
      const floor = new Set(tilesOf(floors))
      const isFloor = (tile: string) => floor.has(tile)
      expect(tilesOf(walls).filter(isFloor)).toEqual([])
      const standing = [...furniture, ...fixtures].map(onTiles)
      expect(tilesOf(standing).every(isFloor)).toBe(true)
      expect(tilesOf(floors)).toHaveLength(
        floors.reduce(
          (sum, each) => sum + (each.width * each.height) / 3200 ** 2,
          0,
        ),
      )
      for (const { x, y } of Object.values(markers)) {
        const tile = [x, y].map((each) => Math.floor(each / 3200))
        expect(isFloor(tile.join())).toBe(true)
      }
    }
  })

  it("has the ways into guest rooms, the guest's spot there, and key slots", () => {
    const roomOf = (map: string, label: string, hallwayX: number) => ({
      hallwayEntrance: inRoom("hallway", { x: hallwayX, y: 25600 }),
      interiorEntrance: inRoom(map, { x: 28800, y: 41600 }),
      guestDestination: inRoom(map, { x: 28800, y: 35200 }),
      keySlot: { label, width: 1600, height: 1600 },
    })
    expect(largeInn.guestRooms).toMatchObject({
      "room-3": roomOf("room-3", "3", 83200),
      "room-1": roomOf("room-1", "1", 137600),
      "room-5": roomOf("room-5", "5", 28800),
    })
    // In front of the hallway, the same seen from the other side: the way in
    // is in front of the door, and the guest's spot further in
    for (const map of SOUTH_ROOMS) {
      const { hallwayEntrance, interiorEntrance, guestDestination, keySlot } =
        largeInn.guestRooms[map]
      const door = largeInn.rooms.hallway.doors.find(
        ({ to }) => to.room === map,
      )!
      expect(hallwayEntrance).toEqual(
        largeInn.rooms.hallway.markers[`${map}-door`],
      )
      expect(hallwayEntrance.x).toBe(door.x + door.width / 2)
      expect(interiorEntrance).toEqual(
        inRoom(map, { x: 8 * TILE, y: 3 * TILE }),
      )
      expect(guestDestination).toEqual(
        inRoom(map, { x: 9 * TILE, y: 5 * TILE }),
      )
      expect(keySlot).toMatchObject({ label: map.slice(-1), width: TILE / 2 })
    }
  })
})
