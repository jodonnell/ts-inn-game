import { describe, expect, it } from "vitest"
import { stepArrivals } from "@/src/sim/arrivals"
import { bedOf } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { MASTER_BEDROOM, ROOM_5 } from "@/src/sim/dialogue"
import { doorOf, doorTowards } from "@/src/sim/doors"
import { isFull, otherRoomFor, roomToOffer } from "@/src/sim/freeRooms"
import { interactionsOf } from "@/src/sim/interaction"
import { isToMakeUp } from "@/src/sim/makingUp"
import { isUpForMouse } from "@/src/sim/mice"
import { stepGoose } from "@/src/sim/goose"
import { dayReportOf } from "@/src/sim/report"
import { innWorld } from "@/src/sim/rooms"
import { tick } from "@/src/sim/tick"
import { toDoFor } from "@/src/sim/toDo"
import { whereItGoes } from "@/src/sim/whereTo"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { walkToGoal } from "@/src/sim/strolling"
import { keepPromises, keyToGive, toldTo } from "@/src/sim/talking"
import { roomAt, type Place } from "@/src/sim/world"
import { dusted } from "../dusted"
import { quietInn as world } from "../quietInn"
import { isFullyClean } from "@/src/sim/faults"
import { emptyInn, playUntil, withMess } from "./sallysDay"
import { at, DAY, fridayNight, HOUR, minutesOf, NO_TROUBLE } from "./saturday"
import { allDone } from "./allDone"

const ROOMS = Object.keys(world.guestRooms)
const without = (...rooms: readonly string[]) =>
  ROOMS.filter((room) => !rooms.includes(room))

const game = createGame(world, { seed: 1, players: ["ann", "bob"] })
const [ann, bob] = game.players
/** Not the first guest, who can only be told that their room is to be cleaned. */
const walkIn: Guest = {
  ...game.guests.find(({ plan }) => plan === "wait")!,
  id: "walk-in",
}

/** All made up, with these rooms closed, others taken, and one who waits for a room. */
const inn = (
  closedRooms: readonly string[],
  taken: readonly string[] = [],
): GameState => ({
  // At noon, long after they have asked
  ...at({ ...game, ...dusted(world), mud: [], closedRooms }, 12 * HOUR),
  guests: [
    walkIn,
    ...taken.map((room): Guest => ({
      ...{ ...walkIn, id: `guest of ${room}`, plan: "stay", room },
      place: world.guestRooms[room].guestDestination,
    })),
  ],
  keys: Object.fromEntries(
    ROOMS.map((room) => [
      room,
      taken.includes(room) ? { kind: "guest", id: `guest of ${room}` } : "rack",
    ]),
  ),
  fixtures: allDone(game.fixtures),
  litter: Object.fromEntries(
    Object.keys(game.litter).map((id) => [id, { kind: "putAway" }]),
  ),
})

/** What E does for each player at this place, while the other is somewhere else. */
const tapsAt = (state: GameState, place: Place) =>
  [ann, bob].map(
    ({ id }) =>
      interactionsOf(
        world,
        {
          ...state,
          players: [ann, bob].map((each) =>
            each.id === id ? { ...each, place } : each,
          ),
        },
        { id, place },
        CONFIG,
      ).tap,
  )

describe("offering rooms", () => {
  const answers = (state: GameState) => {
    const talk = { guest: walkIn.id, line: "needsRoomAgain", since: 0 } as const
    const players = [{ ...ann, place: world.desk, talk }, bob]
    return toldTo(world, { ...state, players }, "ann")!.choices
  }

  it.each(ROOMS)("never names %s while it is closed", (room) => {
    const others = without(room)
    // From none taken to all of them
    for (let count = 0; count <= others.length; count += 1) {
      const state = inn([room], others.slice(0, count))
      expect(roomToOffer(world, state)).not.toBe(room)
      expect(otherRoomFor(world, state)).toBe(others[count] ?? null)
    }
  })

  it("has another room to offer at once while Room 5 is closed", () => {
    const open = answers(inn([]))
    expect(open).toContain("offerRoom5")
    expect(open).not.toContain("offerRoom")
    const closed = answers(inn([ROOM_5]))
    expect(closed).not.toContain("offerRoom5")
    expect(closed).toContain("offerRoom")
    const [first] = without(ROOM_5, MASTER_BEDROOM)
    expect(roomToOffer(world, inn([ROOM_5]))).toBe(first)
  })

  it("doesn't offer the master bedroom, or let them choose it, while that is closed", () => {
    const offers = ["offerMaster", "letThemChoose"]
    expect(answers(inn([]))).toEqual(expect.arrayContaining(offers))
    for (const offer of offers)
      expect(answers(inn([MASTER_BEDROOM]))).not.toContain(offer)
  })

  it.each([[[ROOMS[3], ROOMS[4]]], [[ROOMS[0], ROOMS[2]]], [ROOMS]])(
    "is full once others have all but the closed ones: %o",
    (closed) => {
      const [last, ...others] = without(...closed)
      const full = inn(closed, last ? [last, ...others] : [])
      expect(isFull(world, full.guests, full)).toBe(true)
      expect(answers(full)).toEqual(["noRoomTonight"])
      const promised: GameState = {
        ...full,
        guests: [{ ...walkIn, answer: "given" }, ...full.guests.slice(1)],
      }
      const { guests } = keepPromises(world, promised, full)
      expect(guests[0].answer).toBe("letDown")
      if (!last) return
      const oneFree = inn(closed, others)
      expect(isFull(world, oneFree.guests, oneFree)).toBe(false)
    },
  )
})

describe("the key of a closed room", () => {
  const atHook = (room: string): Place => {
    const { x, y, width, height } = world.guestRooms[room].keySlot
    return { x: x + width / 2, y: y + height + CONFIG.playerHalfSize }
  }

  it.each(ROOMS)("stays on its hook: %s", (room) => {
    const take = { kind: "takeKey", room }
    expect(tapsAt(inn([]), atHook(room))).toEqual([take, take])
    for (const tap of tapsAt(inn([room]), atHook(room)))
      expect(tap).not.toEqual(take)
  })

  it("can be hung up again, but given to nobody, by who has it in hand", () => {
    const [room] = ROOMS
    const holding = (closed: readonly string[]): GameState => {
      const state = inn(closed)
      const keys = { ...state.keys, [room]: { kind: "player", id: ann.id } }
      return { ...state, keys } as GameState
    }
    expect(keyToGive(holding([]), ann.id, walkIn.id)).toBe(room)
    expect(keyToGive(holding([room]), ann.id, walkIn.id)).toBeNull()
    expect(tapsAt(holding([room]), atHook(room))[0]).toEqual({
      ...{ kind: "returnKey", room },
    })
  })
})

describe("the door of a closed room", () => {
  const TILE = CONFIG.unitsPerTile
  const doorTaps = (state: GameState, place: Place) =>
    tapsAt(state, place).map((tap) => (tap?.kind === "door" ? tap.door : null))

  it.each(ROOMS)(
    "can't be opened from the hallway or from inside: %s",
    (room) => {
      const { id } = doorOf(world, room)!
      const { hallwayEntrance, interiorEntrance } = world.guestRooms[room]
      for (const place of [hallwayEntrance, interiorEntrance]) {
        expect(doorTaps(inn([]), place)).toEqual([id, id])
        expect(doorTaps(inn(without(room)), place)).toEqual([id, id])
        expect(doorTaps(inn([room]), place)).toEqual([null, null])
      }
    },
  )

  it("lets nobody through who goes by themselves", () => {
    const [room] = ROOMS
    const { hallwayEntrance, guestDestination } = world.guestRooms[room]
    const steps = Math.ceil((4 * TILE) / CONFIG.guestSpeed)
    /** Whether they are in the room, or its door is open, some time after. */
    const getsIn = (state: GameState) => {
      let at: Pick<Guest, "place" | "through"> = { place: hallwayEntrance }
      let { doors } = state
      for (let i = 0; i < steps; i += 1) {
        const around = { ...state, doors }
        const walked = walkToGoal(world, around, at, guestDestination, CONFIG)
        at = { place: walked.place, through: walked.through }
        doors = walked.doors
      }
      return roomAt(world, at.place) === room || doors[doorOf(world, room)!.id]
    }
    expect(getsIn(inn([]))).toBe(true)
    expect(getsIn(inn([room]))).toBe(false)
  })
})

/** Everything in these rooms as guests leave it for good, and with a full bin. */
const messy = (state: GameState, rooms: readonly string[]): GameState => ({
  ...state,
  fixtures: {
    ...state.fixtures,
    ...Object.fromEntries(
      rooms.map((room) => [
        bedOf(world, room)!.id,
        { done: false, work: 0, linen: "none" as const },
      ]),
    ),
  },
  bins: {
    ...state.bins,
    ...Object.fromEntries(rooms.map((room) => [room, CONFIG.binHolds])),
  },
})
/** Nobody is staying, or waiting for a room. */
const empty = (closedRooms: readonly string[]): GameState => {
  const state = inn(closedRooms)
  const bins = Object.fromEntries(
    Object.keys(state.bins).map((room) => [room, 0]),
  )
  return { ...state, guests: [], bins }
}
const SOME = [[ROOMS[3], ROOMS[4]], [ROOMS[0], ROOMS[2]], [ROOMS[1]]]

describe("a closed room that is a mess", () => {
  it.each(SOME)("is in no report", (...closed) => {
    const day = 1
    const report = (rooms: readonly string[]) => {
      const { undone, binsLeft } = dayReportOf(
        ...([world, messy(empty(rooms), ROOMS), day, CONFIG] as const),
      )
      return { undone, binsLeft }
    }
    expect(report([])).toEqual({ undone: ROOMS, binsLeft: [] })
    const left = { undone: without(...closed), binsLeft: [] }
    expect(report(closed)).toEqual(left)
    const onlyBins = (rooms: readonly string[]) => {
      const { fixtures } = empty([])
      const state = { ...messy(empty(rooms), ROOMS), fixtures }
      return dayReportOf(world, state, day, CONFIG).binsLeft
    }
    expect(onlyBins([])).toEqual(ROOMS)
    expect(onlyBins(closed)).toEqual(without(...closed))
  })

  it.each(ROOMS)("isn't to be made up: %s", (room) => {
    const isAsked = (closed: readonly string[]) =>
      isToMakeUp(world, messy(empty(closed), [room]), room)
    expect(isAsked([])).toBe(true)
    expect(isAsked(without(room))).toBe(true)
    expect(isAsked([room])).toBe(false)
  })
})

it("has nobody come for a closed room", () => {
  const countOn = (closed: readonly string[], seed: number) => {
    const start = at({ ...empty(closed), random: seed }, DAY + 6 * HOUR)
    return stepArrivals(world, start, CONFIG).arrivals.due.length
  }
  for (const seed of [1, 2, 3, 4, 5])
    for (const closed of [...SOME, ROOMS])
      expect(countOn(closed, seed)).toBe(countOn([], seed) - closed.length)
})

describe("where things go", () => {
  const { hallwayEntrance } = world.guestRooms[ROOMS[1]]
  const hallway = roomAt(world, hallwayEntrance)
  /** Where each of the two is shown to, with this in hand, from the hallway. */
  const shown = (state: GameState) =>
    [ann, bob].map(({ id }) => {
      const player = { id, place: hallwayEntrance }
      const other = { ...(id === ann.id ? bob : ann) }
      const { litter, linen } = state
      const held = { kind: "carried", by: id } as const
      const inHand = {
        litter: Object.fromEntries(
          Object.entries(litter).map(([each, now]) => [
            each,
            now.kind === "carried" ? held : now,
          ]),
        ),
        linen: Object.fromEntries(
          Object.entries(linen).map(([each, now]) => [
            each,
            { ...now, ...held },
          ]),
        ),
      }
      const players = [player, other]
      const now: GameState = { ...state, ...inHand, players }
      return whereItGoes(world, now, player, CONFIG).door
    })
  const both = <T>(one: T) => [one, one]
  const thingIn = (room: string, kind: string) =>
    world.rooms[room].litter.find((each) => each.kind === kind)!.id
  const holding = (state: GameState, id: string): GameState => ({
    ...state,
    litter: { ...state.litter, [id]: { kind: "carried", by: ann.id } },
  })

  it.each(ROOMS)("never points at a closed room: %s", (room) => {
    const door = doorOf(world, room)!.id
    const pillow = thingIn(room, "pillow")
    expect(shown(holding(empty([]), pillow))).toEqual(both(door))
    expect(shown(holding(empty([room]), pillow))).toEqual(both(null))
    // Any other bin will do.
    const bottle = thingIn(room, "bottle")
    expect(shown(holding(empty([]), bottle))).toEqual(both(door))
    for (const to of shown(holding(empty([room]), bottle))) {
      expect(to).not.toBeNull()
      expect(to).not.toBe(door)
    }
  })

  it("sends clean sheets back to their shelf, if only a closed room lacks some", () => {
    const [room] = ROOMS
    const sheets = { kind: "carried", by: ann.id, is: "clean" } as const
    const having = (closed: readonly string[]): GameState => ({
      ...messy(empty(closed), [room]),
      linen: { "linen-1": sheets },
    })
    const closet = Object.keys(world.rooms).find((each) =>
      world.rooms[each].furniture.some(({ kind }) => kind === "linens"),
    )!
    expect(shown(having([]))).toEqual(both(doorOf(world, room)!.id))
    const towards = doorTowards(world, hallway, [closet])
    expect(shown(having([room]))).toEqual(both(towards))
  })

  it("points at no closed door for what lies in there of the room one makes up", () => {
    const [own, other] = ROOMS
    const id = thingIn(own, "pillow")
    const { x, y } = world.guestRooms[other].guestDestination
    const left = (closed: readonly string[]) => {
      const state = empty(closed)
      const litter = { ...state.litter, [id]: { kind: "floor", x, y } as const }
      const player = { ...ann, place: world.guestRooms[own].interiorEntrance }
      const now = { ...state, litter, players: [player, bob] }
      return toDoFor(world, now, player, CONFIG).doors
    }
    expect(left([])).toEqual([doorOf(world, own)!.id])
    expect(left([other])).toEqual([])
  })
})

describe("animals", () => {
  it("has the goose leave a closed door alone, whoever is behind it", () => {
    const [room] = ROOMS
    const { id } = doorOf(world, room)!
    const { hallwayEntrance, guestDestination } = world.guestRooms[room]
    const isBangedOpen = (closed: readonly string[]) => {
      const state = empty(closed)
      let now: GameState = {
        ...state,
        players: [{ ...ann, place: guestDestination }],
        goose: { place: hallwayEntrance, does: "stalks", since: state.step },
      }
      for (let i = 0; i < 20 * CONFIG.stepsPerSecond; i += 1) {
        now = { ...stepGoose(world, now, CONFIG), step: now.step + 1 }
        if (now.doors[id]) return true
      }
      return false
    }
    expect(isBangedOpen([])).toBe(true)
    expect(isBangedOpen([room])).toBe(false)
  })

  it("has the mouse come though the room that brings it is closed and clean", () => {
    const [room, { mouse }] = Object.entries(innWorld.guestRooms).find(
      ([, each]) => each.mouse,
    )!
    const { before } = mouse!
    const start = createGame(innWorld, { seed: 1, players: ["ann", "bob"] })
    // Upstairs, and awaited there
    const place = innWorld.guestRooms[before].hallwayEntrance
    const players = [{ ...start.players[0], place }, start.players[1]]
    const isUp = (closedRooms: readonly string[]) => {
      let now: GameState = {
        ...{ ...start, players, closedRooms, ...dusted(innWorld) },
        fixtures: inn([]).fixtures,
        litter: inn([]).litter,
      }
      for (let i = 0; i < CONFIG.stepsPerSecond; i += 1)
        now = tick(innWorld, now, {})
      const guest = now.guests.find((each) => each.room === room)
      return isUpForMouse(guest!.doing)
    }
    expect(isUp([])).toBe(false)
    expect(isUp([before])).toBe(true)
  })
})

describe("Sally, with rooms closed", () => {
  const { firstDay } = CONFIG.maid
  const rooms = Object.keys(innWorld.guestRooms)
  const [closed, open, alsoClosed] = rooms
  const { bathroom, guestDestination } = innWorld.guestRooms[closed]
  const patch = (id: string, { x, y }: Place) => {
    const { width, height } = CONFIG.mudPatch
    return { id, x, y, width, height, work: 0 }
  }
  const mud = [
    patch("mud-1-a", guestDestination),
    patch("mud-2-a", innWorld.guestRooms[open].hallwayEntrance),
  ]
  /** Her day, with these rooms left for good. */
  const dayOf = (left: readonly string[]) =>
    playUntil(
      {
        ...withMess(emptyInn(firstDay, 9 * HOUR), left),
        ...{ mud, closedRooms: [closed, alsoClosed] },
      },
      firstDay * DAY + 17 * HOUR,
    )
  // One room takes her most of a day.
  const cleaning = dayOf([closed, open])
  const mopping = dayOf([closed])

  it("turns over the open ones", () => {
    expect(isFullyClean(innWorld, cleaning.at(-1)!, open)).toBe(true)
  })

  it("mops up all mud that isn't in a closed one", () => {
    const last = mopping.at(-1)!
    expect(last.mud.map(({ id }) => id)).toEqual([mud[0].id])
  })

  it.each([
    ["with others to clean", cleaning],
    ["with nothing else to do", mopping],
  ])(
    "leaves the closed ones as they are, with their doors shut, %s",
    (_, states) => {
      const [first, last] = [states[0], states.at(-1)!]
      for (const { id } of innWorld.rooms[closed].litter)
        expect(last.litter[id]).toEqual(first.litter[id])
      const bed = bedOf(innWorld, closed)!.id
      expect(last.fixtures[bed]).toEqual(first.fixtures[bed])
      const own = [closed, alsoClosed].map((room) => doorOf(innWorld, room)!.id)
      for (const { maid, doors } of states) {
        expect(own.some((id) => doors[id])).toBe(false)
        if (!maid.here) continue
        const { room, place } = maid.here
        expect([closed, bathroom]).not.toContain(room)
        expect([closed, bathroom]).not.toContain(roomAt(innWorld, place))
      }
    },
  )
})

it.each([
  ["two at the far end", ["room-4", "room-5"]],
  ["two others", ["room-2", "room-3"]],
])("goes on for a day with %s closed", (_, closed) => {
  const night = fridayNight(innWorld, { players: ["ann", "bob"] })
  const isTheirs = ({ room }: Pick<Guest, "room">) =>
    room !== null && closed.includes(room)
  const keys = Object.fromEntries(closed.map((room) => [room, "rack" as const]))
  const start: GameState = {
    ...night,
    // Drawn anew who comes on Saturday
    arrivals: { day: 0, came: 0, due: [] },
    troubles: { ...NO_TROUBLE.troubles, day: 1 },
    guests: night.guests.filter((guest) => !isTheirs(guest)),
    ...{ closedRooms: closed, keys: { ...night.keys, ...keys } },
  }
  const doors = closed.map((room) => doorOf(innWorld, room)!.id)
  const states = [start]
  while (minutesOf(states.at(-1)!) < DAY + 20 * HOUR)
    states.push(tick(innWorld, states.at(-1)!, {}))
  expect(states.some(({ arrivals }) => arrivals.came > 0)).toBe(true)
  for (const [i, state] of states.entries()) {
    expect(doors.some((id) => state.doors[id])).toBe(false)
    expect(state.guests.some(isTheirs)).toBe(false)
    for (const { place } of state.guests)
      expect(closed).not.toContain(roomAt(innWorld, place))
    if (i % 200 === 0) expect(stateOf(state, innWorld)).toBe(state)
  }
})
