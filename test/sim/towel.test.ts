import { describe, expect, it } from "vitest"
import { bedOf, spotInBed, wayToBed, wayToDesk } from "@/src/sim/beds"
import { readSave, writeSave } from "@/src/save/format"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import { type GameState, type Player } from "@/src/sim/state"
import { happinessOf, stayOf } from "@/src/sim/stays"
import { towelIdsOf } from "@/src/sim/towels"
import { middleOf, roomAt, type Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { saidOut } from "./heard"
import { Person, type Script, type Target } from "./play"
import { at, DAY, HOUR } from "./saturday"
import { tallInn } from "./tallInn"
import { aTowel, inHandOf, towelsOf } from "./towelsOf"
import { asleepSince, awakeSince, outOfBed } from "./tired"
import { dusted } from "../dusted"
import { PRESS, guestOf, playerOf, withGuest } from "./states"
import { allDone } from "./allDone"
import { busyMorning } from "./busyMorning"

const { playerHalfSize: half } = CONFIG
const CLOSET = "supply-closet"
const SHELVES = world.rooms[CLOSET].furniture.find(
  ({ kind }) => kind === "towels",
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

/** Whether a player has a towel from the closet in hand. */
const hasTowel = ({ towels }: GameState, id = "ann") =>
  Object.values(towels).some((at) => at.kind === "carried" && at.by === id)
const step = (state: GameState, inputs: Inputs = {}) =>
  frozenTick(world, state, inputs)
const tapOf = (state: GameState, id = "ann") =>
  interactionsOf(world, state, playerOf(state, id), CONFIG).tap

/** Somebody in the inn, with a towel from the closet in hand or not. */
type Somebody = Player & Readonly<{ hasTowel?: true }>

/** Everybody who stays reads in bed all day, and one has just asked for a towel. */
const wanting = (...somebody: Somebody[]): GameState => {
  const game = busyMorning(world, { seed: 1, players: ["ann"] })
  const state = at(
    {
      ...{ ...game, mud: [], mice: { [ROOM]: "gone" }, ...dusted(world) },
      phone: { ...game.phone, day: 0 },
      fixtures: allDone(game.fixtures),
      guests: game.guests
        .filter(({ wasHere }) => wasHere)
        .map((guest) => ({
          ...{ ...outOfBed(guest), doing: "reading", busyUntil: DAY },
          ...awakeSince(8 * HOUR),
        })),
    },
    10 * HOUR,
  )
  const wants = { what: "towel", since: state.step } as const
  const holders = somebody.filter((each) => each.hasTowel)
  return {
    ...withGuest(state, WANTS, { wants, calledAt: 0 }),
    players: somebody.map(({ id, place }) => ({ id, place })),
    towels: towelsOf(...holders.map(({ id }) => id)),
  }
}
const { doors: SHUT } = wanting({ id: "ann", place: BY_SHELVES })
const BY_BED = wayToBed(world, SHUT, ROOM, interiorEntrance, CONFIG)!.beside
const withTowel = (place: Place, id = "ann"): Somebody => ({
  ...{ id, place },
  hasTowel: true,
})

describe("the shelves of the supply closet", () => {
  it("give a towel with E, and take it back", () => {
    const start = wanting({ id: "ann", place: BY_SHELVES })
    expect(roomAt(world, BY_SHELVES)).toBe(CLOSET)
    expect(tapOf(start)).toEqual({ kind: "takeTowel" })
    const taken = step(start, { ann: PRESS })
    expect(taken.towels).toEqual(towelsOf("ann"))
    expect(tapOf(taken)).toEqual({ kind: "returnTowel" })
    expect(step(taken, { ann: PRESS }).towels).toEqual({})
  })

  it("give one to each of two, also when nobody wants any", () => {
    const start = wanting(
      { id: "ann", place: BY_SHELVES },
      { id: "bob", place: BY_SHELVES },
    )
    const { wants: _, ...content } = guestOf(start, WANTS)
    void _
    const state = {
      ...start,
      guests: start.guests.map((each) => (each.id === WANTS ? content : each)),
    }
    const taken = step(state, { ann: PRESS, bob: PRESS })
    expect(taken.towels).toEqual(towelsOf("ann", "bob"))
  })

  it("give no more while as many as may be are out of the closet", () => {
    const start = wanting(
      { id: "ann", place: BY_SHELVES },
      { id: "bob", place: BY_SHELVES },
    )
    const lying = { kind: "floor", ...hallwayEntrance } as const
    const out = (count: number): GameState => ({
      ...{ ...start, laundry: { ...start.laundry, towels: 9 } },
      towels: Object.fromEntries(
        Object.keys(towelsOf(...Array<string>(count).fill(""))).map((id) => [
          id,
          aTowel(lying),
        ]),
      ),
    })
    expect(tapOf(out(CONFIG.towel.mostOut))?.kind).toBe("noneClean")
    // The last goes to the first of two who reach for it at once.
    const last = out(CONFIG.towel.mostOut - 1)
    expect(tapOf(last)).toEqual({ kind: "takeTowel" })
    const taken = step(last, { ann: PRESS, bob: PRESS })
    expect(Object.keys(taken.towels)).toHaveLength(CONFIG.towel.mostOut)
    expect([hasTowel(taken), hasTowel(taken, "bob")]).toEqual([true, false])
    // One that is back there can be taken again.
    const back = step(taken, { ann: PRESS })
    expect(back.towels).toEqual(last.towels)
    expect(tapOf(back, "bob")).toEqual({ kind: "takeTowel" })
  })

  it.each([
    ["the inn as it is at first", world],
    ["an inn with a wing and a floor", tallInn],
  ])(
    "are never too many to be out at once, with one by one from every rail and shelf of %s",
    (_, inn) => {
      const rails = Object.values(inn.rooms).filter(({ rail }) => rail).length
      const { spares } = CONFIG.innShop.spareLinen
      expect(towelIdsOf(inn, CONFIG).length).toBeGreaterThanOrEqual(
        rails + spares,
      )
    },
  )

  it("give none to whose hands are full, but do to who has a key", () => {
    const start = wanting({ id: "ann", place: BY_SHELVES })
    const carried = { kind: "carried", by: "ann" } as const
    const full = {
      ...start,
      litter: { ...start.litter, "room-1-pillow": carried },
    }
    expect(tapOf(full)?.kind).toBe("putDown")
    const keys = { ...start.keys, "room-5": { kind: "player", id: "ann" } }
    expect(tapOf({ ...start, keys } as GameState)?.kind).toBe("takeTowel")
  })

  it("come after what lies on the floor before them, for empty hands", () => {
    const start = wanting({ id: "ann", place: BY_SHELVES })
    const lying = { kind: "floor", ...BY_SHELVES } as const
    const state = {
      ...start,
      litter: { ...start.litter, "room-1-pillow": lying },
    }
    expect(tapOf(state)).toEqual({ kind: "pickUp", id: "room-1-pillow" })
    const both = { ...state, towels: towelsOf("ann") }
    expect(tapOf(both)).toEqual({ kind: "returnTowel" })
  })

  it("leave the closet's door to who stands at that", () => {
    const { entrance } = world.rooms[CLOSET].markers
    for (const player of [{ id: "ann", place: entrance }, withTowel(entrance)])
      expect(tapOf(wanting(player))?.kind).toBe("door")
  })
})

describe("a towel in hand", () => {
  const start = wanting(withTowel(hallwayEntrance))
  /** In the hallway between two doors, out of reach of both. */
  const inHallway = {
    x: (["room-3", "room-1"] as const)
      .map((room) => world.guestRooms[room].hallwayEntrance.x)
      .reduce((one, other) => (one + other) / 2),
    y: middleOf(world.rooms.hallway.floors[0]).y,
  }
  const [id] = Object.keys(towelsOf("ann"))
  const middleOfTowel = ({ towels }: GameState) => {
    const at = towels[id]
    if (at?.kind !== "floor") throw new Error("It isn't on a floor")
    return middleOf({ ...at, ...CONFIG.towel.size })
  }

  it("is put down at the feet where there is nothing else to do, and is taken up again by anybody", () => {
    const empty = { id: "bob", place: inHallway }
    const held = wanting(withTowel(inHallway), empty)
    expect(tapOf(held)).toEqual({ kind: "putDown", id, thing: "towel" })
    const down = step(held, { ann: PRESS })
    expect(hasTowel(down)).toBe(false)
    expect(middleOfTowel(down)).toEqual(inHallway)
    for (const one of ["ann", "bob"]) {
      expect(tapOf(down, one)).toEqual({ kind: "pickUp", id })
      const up = step(down, { [one]: PRESS })
      expect(up.towels).toEqual(towelsOf(one))
    }
    // Both at once: it goes to the first of them, and there is one.
    const both = step(down, { ann: PRESS, bob: PRESS })
    expect(both.towels).toEqual(towelsOf("ann"))
  })

  it("is one like those from the shelves once it is taken up: to give, and to put back", () => {
    const pickedUpAt = (place: Place) => {
      const lying = { kind: "floor", ...place } as const
      const state = {
        ...wanting({ id: "ann", place }),
        towels: { [id]: aTowel(lying) },
      }
      const up = step(state, { ann: PRESS })
      expect(up.towels).toEqual(towelsOf("ann"))
      return up
    }
    expect(tapOf(pickedUpAt(BY_BED))).toEqual({
      kind: "giveTowel",
      guest: WANTS,
    })
    expect(tapOf(pickedUpAt(BY_SHELVES))).toEqual({ kind: "returnTowel" })
  })

  it("can be put down by one as another takes one up, and lie about with others", () => {
    const held = wanting(withTowel(inHallway), { id: "bob", place: BY_SHELVES })
    const lying = { kind: "floor", ...BY_SHELVES } as const
    const state = {
      ...held,
      towels: { ...held.towels, "towel-2": aTowel(lying) },
    }
    const after = step(state, { ann: PRESS, bob: PRESS })
    expect(middleOfTowel(after)).toEqual(inHallway)
    expect(after.towels["towel-2"]).toEqual(inHandOf("bob"))
  })

  it("leaves no hand free for anything else", () => {
    const thing = world.rooms["room-5"].litter[0]
    const onIt = wanting(withTowel(middleOf(thing)))
    expect(tapOf(onIt)?.kind).toBe("putDown")
    expect(step(onIt, { ann: PRESS }).litter).toEqual(onIt.litter)
  })

  it("stays with who is away for a while, and is put down by who leaves for good", () => {
    const away = step(start, { ann: { ...NO_INPUT, away: "briefly" } })
    expect(playerOf(away).away).toBe(true)
    expect(away.towels).toBe(start.towels)
    const gone = step(away, { ann: { ...NO_INPUT, away: "forGood" } })
    expect(middleOfTowel(gone)).toEqual(hallwayEntrance)
  })
})

describe("coming in to somebody who wants a towel", () => {
  const door = world.rooms[ROOM].doors.find(
    ({ to }) => to.room === roomAt(world, hallwayEntrance),
  )!
  /** Walks in from the hallway. The game as they are just in. */
  const walkedIn = (...players: Somebody[]) => {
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
      guestOf(walkedIn(withTowel(hallwayEntrance)), WANTS).disturbed,
    ).toBeUndefined()
  })

  it("doesn't without one either, alone or behind a player who has one", () => {
    const empty = { id: "bob", place: hallwayEntrance }
    expect(guestOf(walkedIn(empty), WANTS).disturbed).toBeUndefined()
    const both = walkedIn(withTowel(hallwayEntrance), empty)
    expect(guestOf(both, WANTS).disturbed).toBeUndefined()
  })
})

/** The clock once this much of it has gone by since they asked. */
const LATE = stepsIn(CONFIG.phone.lateAfter, CONFIG)
const askedAgo = (state: GameState, steps: number) =>
  withGuest(state, WANTS, {
    wants: { what: "towel", since: state.step - steps },
  })

describe("a towel that takes too long", () => {
  it("costs the guest happiness, once, from two hours on", () => {
    const start = askedAgo(wanting(), LATE - 2)
    const inTime = step(start)
    expect(guestOf(inTime, WANTS).lateWish).toBeUndefined()
    const late = step(inTime)
    expect(guestOf(late, WANTS).lateWish).toBe(true)
    expect(happinessOf(guestOf(late, WANTS))).toBe(
      happinessOf(guestOf(start, WANTS)) + CONFIG.stars.lateWish,
    )
    expect(CONFIG.stars.lateWish).toBeLessThan(0)
    expect(stayOf(guestOf(late, WANTS))?.reasons).toContain("lateWish")
    // They still want it.
    expect(guestOf(late, WANTS).wants).toBeDefined()
    expect(step(late).guests).toBe(late.guests)
  })

  it("costs nothing if it is brought in the last moment", () => {
    const start = askedAgo(wanting(withTowel(BY_BED)), LATE - 1)
    const after = step(start, { ann: PRESS })
    expect(guestOf(after, WANTS).says?.line).toBe("getsTowel")
    expect(guestOf(step(after), WANTS).lateWish).toBeUndefined()
  })

  it("gets a cooler thank you, and costs no more", () => {
    const late = step(askedAgo(wanting(withTowel(BY_BED)), LATE))
    const after = step(late, { ann: PRESS })
    expect(guestOf(after, WANTS).says?.line).toBe("getsTowelLate")
    expect(guestOf(after, WANTS).wants).toBeUndefined()
    expect(happinessOf(guestOf(after, WANTS))).toBe(
      happinessOf(guestOf(late, WANTS)),
    )
  })

  it("also counts for one who is out, or asleep", () => {
    const asleep = asleepSince(10 * HOUR)
    const start = withGuest(askedAgo(wanting(), LATE), WANTS, asleep)
    expect(guestOf(step(start), WANTS).lateWish).toBe(true)
    const { doing: _, ...up } = guestOf(askedAgo(wanting(), LATE), WANTS)
    void _
    const out = { ...up, plan: "out", place: world.wayOut! } as const
    const state = { ...start, guests: [out] }
    expect(guestOf(step(state), WANTS).lateWish).toBe(true)
  })

  it("is over as they go down to check out, and has cost them the same", () => {
    const { doing: _, ...up } = guestOf(wanting(), WANTS)
    void _
    const goes = { ...up, doing: "toBed", checkOutAt: 10 * HOUR } as const
    const start = { ...wanting(), guests: [goes] }
    const going = guestOf(step(start), WANTS)
    expect(going).toMatchObject({ plan: "bringKey", lateWish: true })
    expect(going.wants).toBeUndefined()
    const { wants: __, ...content } = goes
    void __
    const other = guestOf(step({ ...start, guests: [content] }), WANTS)
    expect(other.plan).toBe("bringKey")
    expect(other.lateWish).toBeUndefined()
  })
})

it("has thanks said once, and then nothing left of them", () => {
  const given = step(wanting(withTowel(BY_BED)), { ann: PRESS })
  const { line, since } = guestOf(given, WANTS).says!
  let state = given
  while (state.step < saidOut(line, since) - 1) state = step(state)
  expect(guestOf(state, WANTS).says).toBeDefined()
  expect(guestOf(step(state), WANTS).says).toBeUndefined()
})

describe("bringing a towel to who asked for one", () => {
  const isBrought = (state: GameState, id = "ann") => {
    const after = step(state, { [id]: PRESS })
    expect(guestOf(after, WANTS).wants).toBeUndefined()
    expect(hasTowel(after, id)).toBe(false)
    return after
  }

  it("is a press by them as they read in bed, and they say thank you", () => {
    const start = wanting(withTowel(BY_BED))
    expect(tapOf(start)).toEqual({ kind: "giveTowel", guest: WANTS })
    const after = isBrought(start)
    expect(guestOf(after, WANTS).says).toEqual({
      ...{ line: "getsTowel", since: after.step },
    })
  })

  it("is a press by them as they work at their desk", () => {
    const { beside: place, down } = DESK
    const start = withGuest(wanting(withTowel(place)), WANTS, {
      ...{ doing: "working", place: down },
    })
    expect(tapOf(start)).toEqual({ kind: "giveTowel", guest: WANTS })
    expect(guestOf(isBrought(start), WANTS).says?.line).toBe("getsTowel")
  })

  it("isn't laying it on their bed while they are up in the room", () => {
    const start = withGuest(wanting(withTowel(BY_BED)), WANTS, {
      ...{ doing: "working", place: DESK.down },
    })
    expect(tapOf(start)?.kind).toBe("putDown")
    expect(guestOf(step(start, { ann: PRESS }), WANTS).wants).toBeDefined()
  })

  it("is laying it on the bed of one who sleeps, who sleeps on", () => {
    const start = withGuest(wanting(withTowel(BY_BED)), WANTS, {
      ...asleepSince(10 * HOUR),
    })
    expect(tapOf(start)).toEqual({
      ...{ kind: "leaveTowel", guest: WANTS, bed: BED.id },
    })
    const after = isBrought(start)
    expect(guestOf(after, WANTS)).toMatchObject({ doing: "sleeping" })
    expect(guestOf(after, WANTS).says).toBeUndefined()
    expect(guestOf(after, WANTS).woken).toBeUndefined()
  })

  it.each(["goOut", "out", "comeBack"] as const)(
    "is laying it on the bed of one who is out: %s",
    (plan) => {
      const place = plan === "out" ? world.wayOut! : hallwayEntrance
      const { doing: _, ...up } = guestOf(wanting(), WANTS)
      void _
      const start = wanting(withTowel(BY_BED))
      const state = {
        ...start,
        guests: start.guests.map((each) =>
          each.id === WANTS ? { ...up, plan, place } : each,
        ),
      }
      expect(tapOf(state)?.kind).toBe("leaveTowel")
      expect(guestOf(isBrought(state), WANTS).says).toBeUndefined()
    },
  )

  it("is taken without a word by one who has just been woken", () => {
    const says = { line: "getOut", since: 1 } as const
    const start = withGuest(wanting(withTowel(BY_BED)), WANTS, {
      ...{ doing: { upset: 0 }, busyUntil: 0, woken: 1, says },
    })
    expect(guestOf(isBrought(start), WANTS).says?.line).not.toBe("getsTowel")
  })

  it("isn't for those who want none, nor for who brings none", () => {
    const start = wanting(withTowel(BY_BED))
    const { wants: _, ...content } = guestOf(start, WANTS)
    void _
    const nobody = {
      ...start,
      guests: start.guests.map((each) => (each.id === WANTS ? content : each)),
    }
    expect(tapOf(nobody)?.kind).toBe("putDown")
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
    expect(tapOf(wanting(withTowel(other)))?.kind).toBe("putDown")
  })

  it("is done by the first of two who bring one, and the other keeps theirs", () => {
    const start = wanting(withTowel(BY_BED), withTowel(BY_BED, "bob"))
    const after = step(start, { ann: PRESS, bob: PRESS })
    expect(guestOf(after, WANTS).wants).toBeUndefined()
    expect(Object.values(after.towels)).toEqual([inHandOf("bob")])
  })

  it("is possible from the bed in every guest room", () => {
    for (const room of Object.keys(world.guestRooms)) {
      const { interiorEntrance: from } = world.guestRooms[room]
      const { beside } = wayToBed(world, SHUT, room, from, CONFIG)!
      const guest = {
        ...{ room, place: spotInBed(bedOf(world, room)!, 0) },
        ...asleepSince(10 * HOUR),
      }
      isBrought(withGuest(wanting(withTowel(beside)), WANTS, guest))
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
    const { wants: _, calledAt: __, ...guest } = guestOf(state, WANTS)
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
    yield* person.hearOut("thanksOnPhone")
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
      expect(history.some((state) => guestOf(state, WANTS).wants)).toBe(true)
      expect(
        history.map((state) => guestOf(state, WANTS).says?.line),
      ).toContain("getsTowel")
      expect(guestOf(end, WANTS).wants).toBeUndefined()
      expect(guestOf(end, WANTS).lateWish).toBeUndefined()
      expect(guestOf(end, WANTS).disturbed).toBeUndefined()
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
            (state) => guestOf(state, WANTS).wants !== undefined,
          )
          yield* bringTowel(person("bob"), ROOM)
        })(),
      }),
      (state) => {
        const isHeld = hasTowel(state, "bob")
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
    expect(end.towels).toEqual({})
    expect(guestOf(end, WANTS)).toMatchObject({ says: { line: "getsTowel" } })
    expect(guestOf(end, WANTS).disturbed).toBeUndefined()
  })
})
