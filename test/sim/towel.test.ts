import { describe, expect, it } from "vitest"
import { bedOf, spotInBed, wayToBed, wayToDesk } from "@/src/sim/beds"
import { readSave, writeSave } from "@/src/save/format"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs, type PlayerInput } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import {
  createGame,
  type GameState,
  type Guest,
  type Player,
} from "@/src/sim/state"
import { happinessOf, stayOf } from "@/src/sim/stays"
import { middleOf, roomAt, type Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { saidOut } from "./heard"
import { Person, type Script, type Target } from "./play"
import { at, DAY, HOUR } from "./saturday"

const { playerHalfSize: half } = CONFIG
const PRESS: PlayerInput = {
  ...NO_INPUT,
  interactPressed: true,
  interactHeld: true,
}

const CLOSET = "supply-closet"
const SHELVES = world.rooms[CLOSET].furniture.find(
  ({ kind }) => kind === "linens",
)!
const BY_SHELVES: Place = {
  x: SHELVES.x + SHELVES.width / 2,
  y: SHELVES.y + SHELVES.height + half + 1,
}
const ROOM = "room-3"
const WANTS = "sleeper-room-3-1"
const BED = bedOf(world, ROOM)!
const { hallwayEntrance, interiorEntrance } = world.guestRooms[ROOM]
const DESK = wayToDesk(world, ROOM)!

const guestOf = ({ guests }: GameState, id = WANTS) =>
  guests.find((guest) => guest.id === id)!
const playerOf = ({ players }: GameState, id = "ann") =>
  players.find((player) => player.id === id)!
const step = (state: GameState, inputs: Inputs = {}) =>
  frozenTick(world, state, inputs)
const tapOf = (state: GameState, id = "ann") =>
  interactionsOf(world, state, playerOf(state, id), CONFIG).tap

const withPlayers = (state: GameState, players: readonly Player[]) => ({
  ...state,
  players,
})
const withGuest = (state: GameState, change: Partial<Guest>): GameState => ({
  ...state,
  guests: state.guests.map((each) =>
    each.id === WANTS ? { ...each, ...change } : each,
  ),
})

/** Everybody who stays reads in bed all day, and one has just asked for a towel. */
const wanting = (...players: Player[]): GameState => {
  const game = createGame(world, { seed: 1, players: ["ann"] })
  const state = at(
    {
      ...{ ...game, mud: [], report: null, leaks: { [ROOM]: "fixed" } },
      phone: { ...game.phone, day: 0 },
      fixtures: Object.fromEntries(
        Object.keys(game.fixtures).map((id) => [id, { done: true, work: 0 }]),
      ),
      guests: game.guests
        .filter(({ wasHere }) => wasHere)
        .map((guest) => ({
          ...{ ...guest, doing: "reading", busyUntil: DAY },
          night: { from: 23 * HOUR, until: DAY + 7 * HOUR },
        })),
    },
    10 * HOUR,
  )
  const wants = { what: "towel", since: state.step } as const
  return withPlayers(withGuest(state, { wants, calledOn: 0 }), players)
}
const { doors: SHUT } = wanting({ id: "ann", place: BY_SHELVES })
const BY_BED = wayToBed(world, SHUT, ROOM, interiorEntrance, CONFIG)!.beside
const withTowel = (place: Place, id = "ann"): Player => ({
  ...{ id, place },
  towel: true,
})

describe("the shelves of the supply closet", () => {
  it("give a towel with E, and take it back", () => {
    const start = wanting({ id: "ann", place: BY_SHELVES })
    expect(roomAt(world, BY_SHELVES)).toBe(CLOSET)
    expect(tapOf(start)).toEqual({ kind: "takeTowel" })
    const taken = step(start, { ann: PRESS })
    expect(playerOf(taken).towel).toBe(true)
    expect(tapOf(taken)).toEqual({ kind: "returnTowel" })
    expect(playerOf(step(taken, { ann: PRESS })).towel).toBeUndefined()
  })

  it("give one to each of two, also when nobody wants any", () => {
    const start = wanting(
      { id: "ann", place: BY_SHELVES },
      { id: "bob", place: BY_SHELVES },
    )
    const { wants: _, ...content } = guestOf(start)
    void _
    const state = {
      ...start,
      guests: start.guests.map((each) => (each.id === WANTS ? content : each)),
    }
    const taken = step(state, { ann: PRESS, bob: PRESS })
    expect(taken.players.map(({ towel }) => towel)).toEqual([true, true])
  })

  it("give none to whose hands are full, but do to who has a key", () => {
    const start = wanting({ id: "ann", place: BY_SHELVES })
    const carried = { kind: "carried", by: "ann" } as const
    const full = { ...start, litter: { ...start.litter, "pillow-1": carried } }
    expect(tapOf(full)?.kind).toBe("putDown")
    const keys = { ...start.keys, "room-5": { kind: "player", id: "ann" } }
    expect(tapOf({ ...start, keys } as GameState)?.kind).toBe("takeTowel")
  })

  it("come after what lies on the floor before them, for empty hands", () => {
    const start = wanting({ id: "ann", place: BY_SHELVES })
    const lying = { kind: "floor", ...BY_SHELVES } as const
    const state = { ...start, litter: { ...start.litter, "pillow-1": lying } }
    expect(tapOf(state)).toEqual({ kind: "pickUp", id: "pillow-1" })
    const both = withPlayers(state, [withTowel(BY_SHELVES)])
    expect(tapOf(both)).toEqual({ kind: "returnTowel" })
  })

  it("leave the closet's door to who stands at that", () => {
    const { entrance } = world.rooms[CLOSET].markers
    for (const player of [{ id: "ann", place: entrance }, withTowel(entrance)])
      expect(tapOf(wanting(player))?.kind).toBe("door")
  })
})

describe("a towel in hand", () => {
  it("does nothing elsewhere: it is never put down, and hands are full", () => {
    const { litter } = wanting()
    const thing = world.rooms["room-5"].litter[0]
    const onIt = {
      x: thing.x + thing.width / 2,
      y: thing.y + thing.height / 2,
    }
    const start = wanting(withTowel(onIt))
    expect(tapOf(start)).toBeNull()
    const after = step(start, { ann: PRESS })
    expect(playerOf(after).towel).toBe(true)
    expect(after.litter).toEqual(litter)
  })

  it("stays with who is away for a while, and is gone with who left", () => {
    const start = wanting(withTowel(hallwayEntrance))
    const away = step(start, { ann: { ...NO_INPUT, away: "briefly" } })
    expect(playerOf(away)).toEqual({
      ...withTowel(hallwayEntrance),
      away: true,
    })
    const still = step(away, { ann: { ...NO_INPUT, away: "briefly" } })
    expect(still.players).toBe(away.players)
    expect(playerOf(step(away)).towel).toBe(true)
    const gone = step(away, { ann: { ...NO_INPUT, away: "forGood" } })
    expect(playerOf(gone).towel).toBeUndefined()
    expect(gone.litter).toEqual(start.litter)
  })
})

describe("coming in to somebody who wants a towel", () => {
  const door = world.rooms[ROOM].doors.find(
    ({ to }) => to.room === roomAt(world, hallwayEntrance),
  )!
  /** Walks in from the hallway. The game as they are just in. */
  const walkedIn = (...players: Player[]) => {
    const start = wanting(...players)
    const moveY = Math.sign(interiorEntrance.y - hallwayEntrance.y) as -1 | 1
    let state: GameState = {
      ...{ ...start, doors: { ...start.doors, [door.id]: true } },
    }
    while (state.players.some(({ place }) => roomAt(world, place) !== ROOM))
      state = step(
        state,
        Object.fromEntries(
          players.map(({ id }) => [id, { ...NO_INPUT, moveY }]),
        ),
      )
    return state
  }

  it("doesn't disturb them with one in hand", () => {
    expect(
      guestOf(walkedIn(withTowel(hallwayEntrance))).disturbed,
    ).toBeUndefined()
  })

  it("does without one, also right behind a player who has one", () => {
    const empty = { id: "bob", place: hallwayEntrance }
    expect(guestOf(walkedIn(empty)).disturbed).toBe(true)
    const both = walkedIn(withTowel(hallwayEntrance), empty)
    expect(guestOf(both).disturbed).toBe(true)
  })
})

/** The clock once this much of it has gone by since they asked. */
const LATE = stepsIn(CONFIG.towel.lateAfter, CONFIG)
const askedAgo = (state: GameState, steps: number) =>
  withGuest(state, { wants: { what: "towel", since: state.step - steps } })

describe("a towel that takes too long", () => {
  it("costs the guest happiness, once, from two hours on", () => {
    const start = askedAgo(wanting(), LATE - 2)
    const inTime = step(start)
    expect(guestOf(inTime).lateTowel).toBeUndefined()
    const late = step(inTime)
    expect(guestOf(late).lateTowel).toBe(true)
    expect(happinessOf(guestOf(late))).toBe(
      happinessOf(guestOf(start)) + CONFIG.stars.lateTowel,
    )
    expect(CONFIG.stars.lateTowel).toBeLessThan(0)
    expect(stayOf(guestOf(late))?.reasons).toContain("lateTowel")
    // They still want it.
    expect(guestOf(late).wants).toBeDefined()
    expect(step(late).guests).toBe(late.guests)
  })

  it("costs nothing if it is brought in the last moment", () => {
    const start = askedAgo(wanting(withTowel(BY_BED)), LATE - 1)
    const after = step(start, { ann: PRESS })
    expect(guestOf(after).says?.line).toBe("getsTowel")
    expect(guestOf(step(after)).lateTowel).toBeUndefined()
  })

  it("gets a cooler thank you, and costs no more", () => {
    const late = step(askedAgo(wanting(withTowel(BY_BED)), LATE))
    const after = step(late, { ann: PRESS })
    expect(guestOf(after).says?.line).toBe("getsTowelLate")
    expect(guestOf(after).wants).toBeUndefined()
    expect(happinessOf(guestOf(after))).toBe(happinessOf(guestOf(late)))
  })

  it("also counts for one who is out, or asleep", () => {
    const asleep = {
      doing: "sleeping",
      night: { from: 0, until: DAY },
    } as const
    const start = withGuest(askedAgo(wanting(), LATE), asleep)
    expect(guestOf(step(start)).lateTowel).toBe(true)
    const { doing: _, ...up } = guestOf(askedAgo(wanting(), LATE))
    void _
    const out = { ...up, plan: "out", place: world.wayOut! } as const
    const state = { ...start, guests: [out] }
    expect(guestOf(step(state)).lateTowel).toBe(true)
  })

  it("is over as they go down to check out, and has cost them the same", () => {
    const { doing: _, ...up } = guestOf(wanting())
    void _
    const goes = { ...up, doing: "toBed", checkOutAt: 10 * HOUR } as const
    const start = { ...wanting(), guests: [goes] }
    const going = guestOf(step(start))
    expect(going).toMatchObject({ plan: "bringKey", lateTowel: true })
    expect(going.wants).toBeUndefined()
    const { wants: __, ...content } = goes
    void __
    const other = guestOf(step({ ...start, guests: [content] }))
    expect(other.plan).toBe("bringKey")
    expect(other.lateTowel).toBeUndefined()
  })
})

it("has thanks said once, and then nothing left of them", () => {
  const given = step(wanting(withTowel(BY_BED)), { ann: PRESS })
  const { line, since } = guestOf(given).says!
  let state = given
  while (state.step < saidOut(line, since) - 1) state = step(state)
  expect(guestOf(state).says).toBeDefined()
  expect(guestOf(step(state)).says).toBeUndefined()
})

describe("bringing a towel to who asked for one", () => {
  const isBrought = (state: GameState, id = "ann") => {
    const after = step(state, { [id]: PRESS })
    expect(guestOf(after).wants).toBeUndefined()
    expect(playerOf(after, id).towel).toBeUndefined()
    return after
  }

  it("is a press by them as they read in bed, and they say thank you", () => {
    const start = wanting(withTowel(BY_BED))
    expect(tapOf(start)).toEqual({ kind: "giveTowel", guest: WANTS })
    const after = isBrought(start)
    expect(guestOf(after).says).toEqual({
      ...{ line: "getsTowel", since: after.step },
    })
  })

  it("is a press by them as they work at their desk", () => {
    const { beside: place, down } = DESK
    const start = withGuest(wanting(withTowel(place)), {
      ...{ doing: "working", place: down },
    })
    expect(tapOf(start)).toEqual({ kind: "giveTowel", guest: WANTS })
    expect(guestOf(isBrought(start)).says?.line).toBe("getsTowel")
  })

  it("is also laying it on their bed, wherever they are in the room", () => {
    const start = withGuest(wanting(withTowel(BY_BED)), {
      ...{ doing: "working", place: DESK.down },
    })
    expect(tapOf(start)).toEqual({
      ...{ kind: "leaveTowel", guest: WANTS, bed: BED.id },
    })
    expect(guestOf(isBrought(start)).says?.line).toBe("getsTowel")
  })

  it("is laying it on the bed of one who sleeps, who sleeps on", () => {
    const start = withGuest(wanting(withTowel(BY_BED)), {
      ...{ doing: "sleeping", night: { from: 0, until: DAY } },
    })
    expect(tapOf(start)?.kind).toBe("leaveTowel")
    const after = isBrought(start)
    expect(guestOf(after)).toMatchObject({ doing: "sleeping" })
    expect(guestOf(after).says).toBeUndefined()
    expect(guestOf(after).woken).toBeUndefined()
  })

  it.each(["goOut", "out", "comeBack"] as const)(
    "is laying it on the bed of one who is out: %s",
    (plan) => {
      const place = plan === "out" ? world.wayOut! : hallwayEntrance
      const { doing: _, ...up } = guestOf(wanting())
      void _
      const start = wanting(withTowel(BY_BED))
      const state = {
        ...start,
        guests: start.guests.map((each) =>
          each.id === WANTS ? { ...up, plan, place } : each,
        ),
      }
      expect(tapOf(state)?.kind).toBe("leaveTowel")
      expect(guestOf(isBrought(state)).says).toBeUndefined()
    },
  )

  it("is taken without a word by one who has just been woken", () => {
    const says = { line: "getOut", since: 1 } as const
    const start = withGuest(wanting(withTowel(BY_BED)), {
      ...{ doing: { upset: 0 }, busyUntil: 0, woken: 1, says },
    })
    expect(guestOf(isBrought(start)).says?.line).not.toBe("getsTowel")
  })

  it("isn't for those who want none, nor for who brings none", () => {
    const start = wanting(withTowel(BY_BED))
    const { wants: _, ...content } = guestOf(start)
    void _
    const nobody = {
      ...start,
      guests: start.guests.map((each) => (each.id === WANTS ? content : each)),
    }
    expect(tapOf(nobody)).toEqual({ kind: "greet", guest: WANTS })
    expect(playerOf(step(nobody, { ann: PRESS })).towel).toBe(true)
    const empty = wanting({ id: "ann", place: BY_BED })
    expect(tapOf(empty)).toEqual({ kind: "greet", guest: WANTS })
    // Nor for the guest of another room
    const other = wayToBed(
      world,
      SHUT,
      "room-1",
      world.guestRooms["room-1"].interiorEntrance,
      CONFIG,
    )!.beside
    expect(tapOf(wanting(withTowel(other)))?.kind).toBe("greet")
  })

  it("is done by the first of two who bring one, and the other keeps theirs", () => {
    const start = wanting(withTowel(BY_BED), withTowel(BY_BED, "bob"))
    const after = step(start, { ann: PRESS, bob: PRESS })
    expect(guestOf(after).wants).toBeUndefined()
    expect(after.players.map(({ towel }) => towel)).toEqual([undefined, true])
  })

  it("is possible from the bed in every guest room", () => {
    for (const room of Object.keys(world.guestRooms)) {
      const { interiorEntrance: from } = world.guestRooms[room]
      const { beside } = wayToBed(world, SHUT, room, from, CONFIG)!
      const guest = {
        ...{ room, place: spotInBed(bedOf(world, room)!, 0) },
        doing: "sleeping" as const,
        night: { from: 0, until: DAY },
      }
      isBrought(withGuest(wanting(withTowel(beside)), guest))
    }
  })
})

/** What E would do for a player: one of these. */
const spot = (
  name: string,
  kinds: readonly string[],
  ...maps: string[]
): Target => ({
  ...{ name, maps: () => maps },
  isIt: ({ tap }) => tap !== null && kinds.includes(tap.kind),
})
const thePhone = spot(
  "the phone",
  ["answerPhone"],
  roomAt(world, middleOf(world.phone!)),
)
const theShelves = spot("the shelves", ["takeTowel"], CLOSET)
const whoAsked = (room: string) =>
  spot("who asked", ["giveTowel", "leaveTowel"], room)

describe("from the ring to the thanks", () => {
  /** All read, and the one in this room, instead of who had it, is about to call. */
  const aboutToCall = (
    room: string,
    places: Readonly<Record<string, Place>>,
  ): GameState => {
    const state = wanting()
    const { wants: _, calledOn: __, ...guest } = guestOf(state)
    void [_, __]
    const calls = [{ at: 10 * HOUR + 1, by: WANTS }]
    return {
      ...{ ...state, phone: { ...state.phone, calls } },
      guests: [
        ...state.guests.filter(
          (each) => each.id !== WANTS && each.room !== room,
        ),
        { ...guest, room, place: spotInBed(bedOf(world, room)!, 0) },
      ],
      players: Object.entries(places).map(([id, place]) => ({ id, place })),
    }
  }
  const { behind } = world.counter!
  const AT_PHONE = {
    x: middleOf(world.phone!).x,
    y: behind.y + behind.height - half - 1,
  }

  /** Plays until every script is through. */
  const play = (
    start: GameState,
    write: (person: (id: string) => Person) => Readonly<Record<string, Script>>,
    then = (state: GameState) => state,
  ) => {
    const seen = { state: start, seconds: 0 }
    const scripts = Object.entries(write((id) => new Person(seen, id, world)))
    const history = [start]
    for (;;) {
      const inputs = scripts.flatMap(([id, script]) => {
        const next = script.next()
        return next.done ? [] : [[id, next.value] as const]
      })
      if (inputs.length === 0) return history
      seen.state = then(step(seen.state, Object.fromEntries(inputs)))
      seen.seconds += 1 / CONFIG.stepsPerSecond
      history.push(seen.state)
    }
  }
  const isRinging = ({ phone }: GameState) => phone.rings !== undefined
  function* takeCall(person: Person): Script {
    yield* person.waitUntil("it rings", isRinging)
    yield* person.goAndTap(thePhone)
    yield* person.answer("bringTowel")
    yield* person.hearOut("thanksForTowel")
  }
  function* bringTowel(person: Person, room: string): Script {
    yield* person.goAndTap(theShelves)
    yield* person.goAndTap(whoAsked(room))
  }

  it.each(Object.keys(world.guestRooms))(
    "is time enough for a player alone, to %s",
    (room) => {
      const history = play(aboutToCall(room, { ann: AT_PHONE }), (person) => ({
        ann: (function* () {
          yield* takeCall(person("ann"))
          yield* bringTowel(person("ann"), room)
        })(),
      }))
      const end = history.at(-1)!
      expect(history.some((state) => guestOf(state).wants)).toBe(true)
      expect(history.map((state) => guestOf(state).says?.line)).toContain(
        "getsTowel",
      )
      expect(guestOf(end).wants).toBeUndefined()
      expect(guestOf(end).lateTowel).toBeUndefined()
      expect(guestOf(end).disturbed).toBeUndefined()
    },
  )

  it("can be shared by two in different rooms, with the game saved on the way", () => {
    const places = {
      ann: AT_PHONE,
      bob: world.guestRooms["room-2"].hallwayEntrance,
    }
    let saves = 0
    const history = play(
      aboutToCall(ROOM, places),
      (person) => ({
        ann: takeCall(person("ann")),
        bob: (function* () {
          yield* person("bob").waitUntil(
            "the wish is known",
            (state) => guestOf(state).wants !== undefined,
          )
          yield* bringTowel(person("bob"), ROOM)
        })(),
      }),
      (state) => {
        const isHeld = playerOf(state, "bob").towel === true
        if (!isHeld || saves > 0) return state
        saves += 1
        const read = readSave(writeSave(state))
        if (!read.ok) throw new Error(read.problem)
        expect(read.state).toEqual(state)
        return read.state
      },
    )
    expect(saves).toBe(1)
    const end = history.at(-1)!
    expect(end.players.some(({ towel }) => towel)).toBe(false)
    expect(guestOf(end)).toMatchObject({ says: { line: "getsTowel" } })
    expect(guestOf(end).disturbed).toBeUndefined()
  })
})
