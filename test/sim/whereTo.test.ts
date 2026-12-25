import { describe, expect, it } from "vitest"
import { BLACKOUT } from "@/src/sim/blackout"
import { isInBed } from "@/src/sim/beds"
import { CONFIG } from "@/src/sim/config"
import { interactionsOf, type TapTarget } from "@/src/sim/interaction"
import { bigBagIdOf } from "@/src/sim/litter"
import { isInReach } from "@/src/sim/reach"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { isStuck } from "@/src/sim/walking"
import { whereItGoes, type Goal } from "@/src/sim/whereTo"
import { middleOf, roomAt, type Place, type Rect } from "@/src/sim/world"
import { towelsOf } from "./towelsOf"
import { bodyOf } from "@/src/sim/standing"

const { reach } = CONFIG
const CLOSET = "supply-closet"
const rooms = Object.keys(world.rooms)
const hallway = roomAt(world, middleOf(world.rooms.hallway.floors[0]))
const street = rooms.find((room) => world.rooms[room].dumpster)!
const withBin = rooms.filter((room) => world.rooms[room].bin)
/** Something of this kind that lies on a floor at first, and whose it is. */
const firstOf = (kind: string) =>
  rooms.flatMap((room) =>
    world.rooms[room].litter
      .filter((thing) => thing.kind === kind)
      .map(({ id }) => ({ id, room })),
  )[0]
const bedIn = (room: string) =>
  world.rooms[room].fixtures.find(({ type }) => type === "bed")!
const inMiddleOf = (room: string) => middleOf(world.rooms[room].floors[0])

const begun = createGame(world, { seed: 1, players: [] })
/** A calm moment with ann here, and bob somewhere else if it is said where. */
const gameOf = (
  ann: Place,
  change: Partial<GameState> = {},
  bob?: Place,
): GameState => ({
  ...begun,
  guests: [],
  players: [
    { id: "ann", place: ann },
    ...(bob ? [{ id: "bob", place: bob }] : []),
  ],
  ...change,
})
const inHand = { kind: "carried", by: "ann" } as const
const holding = (id: string, by = "ann"): Partial<GameState> => ({
  litter: { ...begun.litter, [id]: { kind: "carried", by } },
})

/** Somebody who stays in this room, reads there and wants a towel. */
const wantingIn = (room: string, change: Partial<Guest> = {}): Guest => ({
  ...begun.guests.find((guest) => guest.wasHere)!,
  ...{ id: `guest of ${room}`, room, plan: "stay", doing: "reading" },
  place: middleOf(bedIn(room)),
  wants: { what: "towel", since: 0 },
  ...change,
})
const WANTS_IN = "room-3"
/** At the way in, so away from the bed */
const upIn = (room: string) =>
  wantingIn(room, {
    ...{ doing: undefined, place: world.guestRooms[room].interiorEntrance },
  })

const goalsOf = (state: GameState, id = "ann") =>
  whereItGoes(
    world,
    state,
    state.players.find((player) => player.id === id)!,
    CONFIG,
  )

/** Each way of having something in hand, by what it is. */
const HELD: Readonly<Record<string, Partial<GameState>>> = {
  ...Object.fromEntries(
    ["pillow", "towels", "bottle", "shoe", "book"].map((kind) => [
      kind,
      holding(firstOf(kind).id),
    ]),
  ),
  bag: { bags: { "bag-1": inHand } },
  "big bag": { bags: { [bigBagIdOf(CLOSET, 0)]: inHand } },
  "towel nobody wants": { towels: towelsOf("ann") },
  "towel that is wanted in bed": {
    ...{ towels: towelsOf("ann"), guests: [wantingIn(WANTS_IN)] },
  },
  "towel that is wanted by who is up": {
    ...{ towels: towelsOf("ann"), guests: [upIn(WANTS_IN)] },
  },
  "towel that is wanted by who sleeps": {
    towels: towelsOf("ann"),
    guests: [wantingIn(WANTS_IN, { doing: "sleeping" })],
  },
  nothing: {},
}

type Container = Goal & Readonly<{ room: string; area: Rect }>

/** All that anything could go into or onto, in every room. */
const containersOf = ({ guests }: GameState): Container[] => [
  ...rooms.flatMap((room): Container[] => {
    const { bin, dumpster, can, rail, furniture, fixtures } = world.rooms[room]
    return [
      ...(can ? [{ kind: "can", id: room, room, area: can } as const] : []),
      ...(bin ? [{ kind: "bin", id: room, room, area: bin } as const] : []),
      ...(dumpster
        ? [{ kind: "dumpster", id: room, room, area: dumpster } as const]
        : []),
      ...(rail ? [{ kind: "rail", id: room, room, area: rail } as const] : []),
      ...furniture
        .filter(({ kind }) => kind === "towels")
        .map((area): Container => ({ kind: "towels", id: room, room, area })),
      ...(["wardrobe", "writing-desk"] as const).flatMap((kind) =>
        furniture
          .filter((piece) => piece.kind === kind)
          .map((area): Container => ({ kind, id: room, room, area })),
      ),
      ...fixtures
        .filter(({ type }) => type === "bed")
        .map((area): Container => ({ kind: "bed", id: area.id, room, area })),
    ]
  }),
  // Who is in bed is handed it over that.
  ...guests
    .filter((guest) => !isInBed(guest))
    .map((guest): Container => ({
      ...({ kind: "guest", id: guest.id } as const),
      ...{ room: roomAt(world, guest.place), area: bodyOf(guest, CONFIG) },
    })),
]

/** Whether this tap puts what is in hand into or onto this. */
const putsIn = (tap: TapTarget | null, { kind, id, room }: Container) => {
  switch (tap?.kind) {
    case "throwAway":
      return kind === "bin" && tap.room === id
    case "dump":
      return kind === "dumpster"
    case "putInCan":
      return kind === "can" && tap.room === id
    case "hangBack":
      return kind === "rail" && tap.room === id
    case "tidyAway":
      return kind === tap.into && tap.room === id
    case "returnTowel":
      return kind === "towels" && id === room
    case "putBack":
      return kind === "bed" && tap.bed === id
    case "leaveTowel":
      return kind === "bed" && tap.bed === id
    case "giveTowel":
      // Also by the bed they are in, which it is handed to them over
      return kind === "guest" ? tap.guest === id : kind === "bed"
    default:
      return false
  }
}

/** Where one can stand in reach of something, with nothing else in between. */
const besides = ({ area, room }: Container): Place[] => {
  const off = [-reach + 1, -reach / 2, 0, reach / 2, reach - 1]
  const { x, y, width, height } = area
  return [x, x + width / 2, x + width]
    .flatMap((east) =>
      [y, y + height / 2, y + height].flatMap((south) =>
        off.flatMap((dx) =>
          off.map((dy) => ({
            x: Math.round(east + dx),
            y: Math.round(south + dy),
          })),
        ),
      ),
    )
    .filter(
      (place) =>
        isInReach(place, area, CONFIG) &&
        !isStuck(place, world.rooms[room], CONFIG) &&
        roomAt(world, place) === room,
    )
}

describe("where what a player holds goes", () => {
  // But for one thing: a towel can go back on the shelves while a guest wants one,
  // and they aren't marked then, as that isn't what it was taken for.
  it.each(Object.entries(HELD))(
    "is marked if and only if a tap beside it would put it there: %s",
    (_, held) => {
      const state = gameOf(inMiddleOf(hallway), held)
      const containers = containersOf(state)
      expect(containers.length).toBeGreaterThan(10)
      for (const container of containers) {
        const { kind, id } = container
        const places = besides(container)
        expect(places, `beside ${kind} ${id}`).not.toEqual([])
        const there = places.map((place) => gameOf(place, held))
        const isPut = there.some((each) =>
          putsIn(
            interactionsOf(world, each, each.players[0], CONFIG).tap,
            container,
          ),
        )
        for (const each of [there[0], there.at(-1)!]) {
          const isMarked = goalsOf(each).goals.some(
            (goal) => goal.kind === kind && goal.id === id,
          )
          const isWantedElsewhere =
            kind === "towels" && state.guests.some(({ wants }) => wants)
          expect(isMarked, `${kind} ${id}`).toBe(isPut && !isWantedElsewhere)
        }
      }
    },
  )

  it("is no bin that is full, from when it fills up", () => {
    const [room] = withBin
    const held = holding(firstOf("bottle").id)
    const withIn = (count: number) =>
      goalsOf(
        gameOf(inMiddleOf(room), {
          ...{ ...held, bins: { ...begun.bins, [room]: count } },
        }),
      ).goals
    expect(withIn(CONFIG.binHolds - 1)).toEqual([{ kind: "bin", id: room }])
    expect(withIn(CONFIG.binHolds)).toEqual([])
  })

  it("is no can that is full, from when it fills up", () => {
    const withIn = (count: number) =>
      goalsOf(
        gameOf(inMiddleOf(CLOSET), { ...HELD.bag, cans: { [CLOSET]: count } }),
      ).goals
    expect(withIn(CONFIG.canHolds - 1)).toEqual([{ kind: "can", id: CLOSET }])
    expect(withIn(CONFIG.canHolds)).toEqual([])
  })

  it("is only what is in view: one's own room and what open doors join to it", () => {
    const [room] = withBin
    const door = world.rooms[hallway].doors.find(({ to }) => to.room === room)!
    const held = holding(firstOf("bottle").id)
    const place = inMiddleOf(hallway)
    expect(goalsOf(gameOf(place, held)).goals).toEqual([])
    expect(
      goalsOf(gameOf(place, { ...held, doors: { [door.id]: true } })).goals,
    ).toEqual([{ kind: "bin", id: room }])
  })

  it("is of one's own hands only, wherever the other is", () => {
    const { id, room } = firstOf("pillow")
    const bob = inMiddleOf(room)
    for (const ann of [inMiddleOf(hallway), bob]) {
      const state = gameOf(ann, holding(id, "bob"), bob)
      expect(goalsOf(state)).toEqual({ goals: [], door: null })
      expect(goalsOf(state, "bob").goals).toEqual([
        { kind: "bed", id: bedIn(room).id },
      ])
    }
  })

  it("is nothing while they read the report or see the opening scene, but is while they talk", () => {
    const { id, room } = firstOf("pillow")
    const state = gameOf(inMiddleOf(room), holding(id))
    expect(goalsOf(state).goals).not.toEqual([])
    const as = (change: object): GameState => ({
      ...state,
      players: state.players.map((player) => ({ ...player, ...change })),
    })
    const nowhere = { goals: [], door: null }
    const talk = { guest: "gus", line: "needsRoom" as const, since: 0 }
    expect(goalsOf(as({ talk }))).toEqual(goalsOf(state))
    expect(goalsOf(as({ reads: 0 }))).toEqual(nowhere)
    expect(goalsOf({ ...state, playFrom: null })).toEqual(nowhere)
  })
})

describe("the door towards where it goes", () => {
  const doorOf = (from: string, held: Partial<GameState>) =>
    goalsOf(gameOf(inMiddleOf(from), held)).door
  const between = (from: string, to: string) =>
    world.rooms[from].doors.find((door) => door.to.room === to)!.id
  const bag = HELD.bag
  const fullCan = { cans: { [CLOSET]: CONFIG.canHolds } }

  it("is towards the nearer of the can and the big bin for a bag, and never the can for a big one", () => {
    const [room] = withBin
    const lobby = roomAt(world, world.desk)
    expect(doorOf(room, bag)).toBe(between(room, hallway))
    expect(doorOf(hallway, bag)).toBe(between(hallway, CLOSET))
    expect(doorOf(lobby, bag)).toBe(between(lobby, street))
    for (const at of [CLOSET, street]) expect(doorOf(at, bag)).toBeNull()
    for (const held of [{ ...bag, ...fullCan }, HELD["big bag"]]) {
      expect(doorOf(hallway, held)).toBe(between(hallway, lobby))
      expect(doorOf(CLOSET, held)).toBe(between(CLOSET, hallway))
    }
  })

  it("is the first on the way there, and none once one is there", () => {
    const [room] = withBin
    const lobby = roomAt(world, world.desk)
    const big = HELD["big bag"]
    expect(doorOf(room, big)).toBe(between(room, hallway))
    expect(doorOf(hallway, big)).toBe(between(hallway, lobby))
    expect(doorOf(lobby, big)).toBe(between(lobby, street))
    expect(doorOf(street, big)).toBeNull()
    expect(doorOf(room, {})).toBeNull()
  })

  it("leads to the bathroom for its towels", () => {
    const { id, room } = firstOf("towels")
    const bathroom = world.guestRooms[room].bathroom!
    expect(doorOf(room, holding(id))).toBe(between(room, bathroom))
    expect(doorOf(bathroom, holding(id))).toBeNull()
  })

  it("leads back to the room that rubbish is from, or another if its bin is full", () => {
    const { id, room } = firstOf("bottle")
    const held = holding(id)
    expect(doorOf(hallway, held)).toBe(between(hallway, room))
    const full = { ...held, bins: { ...begun.bins, [room]: CONFIG.binHolds } }
    const other = doorOf(hallway, full)
    const others = withBin.filter((each) => each !== room)
    expect(others.map((each) => between(hallway, each))).toContain(other)
    // Any other bin is as good, if one is in a room with it.
    expect(doorOf(others[0], held)).toBeNull()
  })

  it("leads to no other room for its bin where somebody stays, in or out", () => {
    const { id, room } = firstOf("bottle")
    const full = {
      ...holding(id),
      bins: { ...begun.bins, [room]: CONFIG.binHolds },
    }
    const others = world.rooms[hallway].doors
      .map(({ to }) => to.room)
      .filter((each) => each !== room && withBin.includes(each))
    const stayingIn = (taken: readonly string[], place?: Place) =>
      taken.map((each) =>
        wantingIn(each, { wants: undefined, ...(place && { place }) }),
      )
    const outside = inMiddleOf(street)
    for (const place of [undefined, outside]) {
      const [first, ...rest] = others
      const guests = stayingIn([first], place)
      const free = rest.map((each) => between(hallway, each))
      expect(free).toContain(doorOf(hallway, { ...full, guests }))
      const all = stayingIn(others, place)
      expect(doorOf(hallway, { ...full, guests: all })).toBeNull()
      // Its own is no bother, and a bin where one is stays marked.
      const own = { ...holding(id), guests: stayingIn([room], place) }
      expect(doorOf(hallway, own)).toBe(between(hallway, room))
      expect(goalsOf(gameOf(inMiddleOf(first), { ...full, guests }))).toEqual({
        ...{ goals: [{ kind: "bin", id: first }], door: null },
      })
    }
  })

  it("leads to who wants a towel, also from the closet, and else back there", () => {
    const towel = HELD["towel nobody wants"]
    const wanted = HELD["towel that is wanted in bed"]
    expect(doorOf(hallway, towel)).toBe(between(hallway, CLOSET))
    expect(doorOf(CLOSET, towel)).toBeNull()
    expect(doorOf(hallway, wanted)).toBe(between(hallway, WANTS_IN))
    expect(doorOf(CLOSET, wanted)).toBe(between(CLOSET, hallway))
    expect(doorOf(WANTS_IN, wanted)).toBeNull()
  })
})

describe("the way to the fuse box", () => {
  const box = world.fuseBox!
  const room = roomAt(world, { x: middleOf(box).x, y: box.y + box.height })
  const { stepsPerSecond } = CONFIG
  /** So many seconds after the power went out. */
  const outFor = (seconds: number): Partial<GameState> => ({
    step: seconds * stepsPerSecond,
    power: { out: 0, work: 0 },
  })
  const LONG = BLACKOUT.says + 10

  it("is shown from the box itself and from every room, once players know of it", () => {
    for (const each of rooms) {
      const { goals, door } = goalsOf(gameOf(inMiddleOf(each), outFor(LONG)))
      if (each === room) {
        expect(goals).toEqual([{ kind: "fuses", id: room }])
        expect(door).toBeNull()
      } else {
        expect(goals).toEqual([])
        expect(world.rooms[each].doors.map(({ id }) => id)).toContain(door)
      }
    }
    const early = gameOf(inMiddleOf(room), outFor(BLACKOUT.says - 1))
    expect(goalsOf(early)).toEqual({ goals: [], door: null })
  })

  it("isn't while something is in hand, nor once the power is back", () => {
    const { id, room: own } = firstOf("pillow")
    const at = inMiddleOf(own)
    const held = gameOf(at, holding(id))
    expect(goalsOf({ ...held, ...outFor(LONG) })).toEqual(goalsOf(held))
    const back = { ...outFor(LONG), power: { back: 1 } }
    expect(goalsOf(gameOf(at, back))).toEqual({ goals: [], door: null })
  })
})

describe("the washer that somebody has by its cord", () => {
  const walker = {
    ...{ place: inMiddleOf(hallway), random: 1, began: 0 },
    ...{ does: "off" as const, since: 0, by: "ann" },
  }
  const washer = { kind: "washer", id: CLOSET } as const

  it("goes to its place in the closet, by the door to it", () => {
    const start = gameOf(inMiddleOf(hallway), { walker })
    const { goals, door } = goalsOf(start)
    expect(goals).toEqual([])
    expect(world.rooms[CLOSET].doors.map(({ id }) => id)).toContain(door)
    const doors = { ...start.doors, [door!]: true }
    expect(goalsOf({ ...start, doors }).goals).toEqual([washer])
    const inside = gameOf(inMiddleOf(CLOSET), { walker })
    expect(goalsOf(inside)).toEqual({ goals: [washer], door: null })
  })

  it("is nothing to who hasn't got it", () => {
    const others = { ...walker, by: "bob" }
    const state = gameOf(inMiddleOf(hallway), { walker: others })
    expect(goalsOf(state)).toEqual({ goals: [], door: null })
  })
})
