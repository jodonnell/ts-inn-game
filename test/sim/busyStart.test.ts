import { describe, expect, it } from "vitest"
import { isAsleep } from "@/src/sim/beds"
import { minutesAt } from "@/src/sim/clock"
import { CONFIG, type PurposeId } from "@/src/sim/config"
import type { PromiseId } from "@/src/sim/dialogue"
import { wrongIn } from "@/src/sim/faults"
import { NO_INPUT } from "@/src/sim/input"
import { isDripping } from "@/src/sim/leaks"
import { carriedBy, litterIn, outOfPlaceIn } from "@/src/sim/litter"
import { innWorld } from "@/src/sim/rooms"
import { middleOf, roomAt, type Point, type Rect } from "@/src/sim/world"
import { createGame, type GameState } from "@/src/sim/state"
import { stayOf } from "@/src/sim/stays"
import { toldTo } from "@/src/sim/talking"
import { tick } from "@/src/sim/tick"
import { insideFrontDoor } from "@/src/sim/ways"
import {
  doorTo,
  hookOf,
  Story,
  type Person,
  type Script,
  type Target,
} from "./play"

const { guestRooms, rooms } = innWorld
const start = createGame(innWorld, { seed: 1, players: ["ann"] })
const WALK_IN = "soaked-guest"

/** How far a room's door is from the lobby's, along the hallway. */
const farness = (room: string) =>
  Math.abs(
    guestRooms[room].hallwayEntrance.x - rooms.hallway.markers["lobby-door"].x,
  )
/** The one at the end of the hall. */
const LAST = Object.keys(guestRooms).toSorted(
  (one, other) => farness(other) - farness(one),
)[0]
const OTHERS = Object.keys(guestRooms).filter((room) => room !== LAST)

const sleepersOf = (state: GameState, room: string) =>
  state.guests.filter(
    (guest) => guest.wasHere && isAsleep(guest) && guest.room === room,
  )
/** Who was asleep there as the game started, awake or not. */
const sleepersIn = (state: GameState, room: string) =>
  state.guests.filter((guest) => guest.wasHere && guest.room === room)
const walkIn = ({ guests }: GameState) =>
  guests.find(({ id }) => id === WALK_IN)!

describe("the inn as a game starts", () => {
  it("has one guest asleep in every room but the last", () => {
    for (const room of OTHERS) expect(sleepersOf(start, room)).toHaveLength(1)
    expect(sleepersOf(start, LAST)).toEqual([])
    expect(start.guests).toHaveLength(OTHERS.length + 1)
  })

  it("has two of them check out that day, and none whose room is to leak", () => {
    const today = Math.floor(minutesAt(0, CONFIG) / (24 * 60))
    const sleepers = OTHERS.flatMap((room) => sleepersOf(start, room))
    const [goers, stayers] = [
      sleepers.filter(({ checksOut }) => checksOut === today),
      sleepers.filter(({ checksOut }) => checksOut > today),
    ]
    expect(goers).toHaveLength(2)
    expect(stayers).toHaveLength(OTHERS.length - 2)
    expect(goers.some(({ room }) => guestRooms[room!].leak)).toBe(false)
    // One of them has been there for longer than the other.
    const nights = goers.map(({ cameOn, checksOut }) => checksOut - cameOn)
    expect(nights.toSorted()).toEqual([1, 2])
    expect(walkIn(start).checksOut).toBe(today + 1)
  })

  it("has only the key of the last room on the rack", () => {
    const hung = Object.keys(start.keys).filter(
      (room) => start.keys[room] === "rack",
    )
    expect(hung).toEqual([LAST])
  })

  it("has other things on the floor of the last room in every game, but as many", () => {
    const lyingIn = (seed: number) => {
      const state = createGame(innWorld, { seed, players: ["ann"] })
      expect(createGame(innWorld, { seed, players: ["ann"] })).toEqual(state)
      const lying = litterIn(innWorld, state, LAST)
      lying.forEach((one, i) => {
        for (const other of lying.slice(i + 1))
          expect(isOverlapping(one, other), `${one.id}, ${other.id}`).toBe(
            false,
          )
      })
      return lying.map(({ kind }) => kind)
    }
    const games = Array.from({ length: 40 }, (_, seed) => lyingIn(seed))
    for (const kinds of games) {
      expect(kinds.length).toBe(4)
      expect(kinds.slice(0, 2)).toEqual(["towels", "pillow"])
    }
    const seen = new Set(games.flat())
    expect(seen).toEqual(new Set(rooms[LAST].litter.map(({ kind }) => kind)))
  })

  it("has only the last room left to clean", () => {
    expect(wrongIn(innWorld, start, LAST)).toBe("both")
    for (const room of OTHERS) {
      expect(wrongIn(innWorld, start, room)).toBeNull()
    }
  })
})

const isOverlapping = (one: Rect, other: Rect) =>
  one.x < other.x + other.width &&
  other.x < one.x + one.width &&
  one.y < other.y + other.height &&
  other.y < one.y + one.height

describe("the mud the walk-in brought in", () => {
  const { mudEvery, mudPatch, mudPatches } = CONFIG
  const lobby = rooms[roomAt(innWorld, innWorld.desk)]
  /** Where their feet were when they left a patch. */
  const feetAt = ({ x, y }: Point) => ({ x: x - mudPatch.x, y: y - mudPatch.y })
  const apart = (one: Point, other: Point) =>
    Math.hypot(one.x - other.x, one.y - other.y)

  it("is a few patches from the front door on, as far apart as any", () => {
    const feet = start.mud.map(feetAt)
    expect(feet).toHaveLength(mudPatches)
    const way = [insideFrontDoor(innWorld)!, ...feet]
    for (const [i, spot] of feet.entries()) {
      // Less where they turned
      expect(apart(way[i], spot)).toBeLessThanOrEqual(mudEvery + 2)
      expect(apart(way[i], spot)).toBeGreaterThan(mudEvery / 2)
    }
  })

  it("lies on the open floor of the lobby, and not on the street", () => {
    expect(start.mud).not.toEqual([])
    const solid = [...lobby.walls, ...lobby.furniture, ...lobby.fixtures]
    for (const patch of start.mud) {
      expect(rooms[roomAt(innWorld, middleOf(patch))]).toBe(lobby)
      expect(solid.filter((each) => isOverlapping(patch, each))).toEqual([])
    }
  })

  it.each([[["ann"]], [["ann", "bob"]]])("can all be cleaned by %j", (ids) => {
    const story = new Story(ids, innWorld)
    expect(story.state.mud).not.toEqual([])
    const isAnswered = (state: GameState) => walkIn(state).answer === "given"
    story.play(
      Object.fromEntries(
        ids.map((id, i) => [
          id,
          function* (me: Person) {
            if (i === 0) yield* promise(me)
            yield* me.waitUntil("the guest is answered", isAnswered)
            yield* me.cleanAllMud()
          },
        ]),
      ),
    )
    expect(story.state.mud).toEqual([])
  })

  it("is all they leave in the lobby, also as they walk to their room", () => {
    const guest = walkIn(start)
    let state: GameState = {
      ...start,
      guests: [{ ...guest, plan: "walk", room: LAST }],
    }
    while (walkIn(state).plan === "walk") state = tick(innWorld, state, {})
    const inLobby = state.mud.filter(
      (patch) => rooms[roomAt(innWorld, middleOf(patch))] === lobby,
    )
    expect(inLobby).toEqual(start.mud)
  })

  it("is nowhere in an inn with no front door", () => {
    const { wayOut: _, ...shut } = innWorld
    void _
    const { mud, guests } = createGame(shut, { seed: 1, players: ["ann"] })
    expect(mud).toEqual([])
    expect(guests[0].sinceMud).toBe(0)
  })
})

/** Hears the guest at the desk, and tells them that the last room is to be cleaned. */
function* promise(me: Person): Script {
  yield* me.meetTheGuest()
  yield* me.hear("needsRoom")
  yield* me.answer("cleanFirst")
  yield* me.hearOut("coldAndTired")
}
function* giveTheKey(me: Person): Script {
  yield* me.goAndTap(hookOf(LAST))
  yield* me.meetTheGuest()
  yield* me.hearOut("assigned")
}
/** The one that leaks as somebody is about to go into the last. */
const LEAKING = Object.keys(guestRooms).find((room) => guestRooms[room].leak)!
const isShoutedAbout = ({ leaks }: GameState) => isDripping(leaks[LEAKING])
/** Goes to the door of the last room, where they hear of the leak, and fixes it. */
function* seeToTheLeak(me: Person): Script {
  yield* me.goTo(doorTo(LAST))
  yield* me.waitUntil("there is a leak", isShoutedAbout)
  yield* me.fixLeak()
}
const theOneWithTheLeak: Target = {
  name: "the guest whose room leaks",
  isIt: ({ tap }) => tap?.kind === "talk",
  maps: () => ["hallway"],
}
/** Hears of the leak at the last door, and promises its guest to fix it. */
function* promiseToFixIt(me: Person, how: PromiseId): Script {
  yield* me.goTo(doorTo(LAST))
  yield* me.waitUntil("there is a leak", isShoutedAbout)
  yield* me.goAndTap(theOneWithTheLeak)
  yield* me.answer(how)
}
const isIn =
  (plan: string) =>
  (state: GameState): boolean =>
    walkIn(state).plan === plan

describe("the first guest", () => {
  it("can only be told that the last room is to be cleaned", () => {
    const talk = { guest: WALK_IN, line: "needsRoom", since: 0 } as const
    const players = [{ id: "ann", place: walkIn(start).place, talk }]
    const told = toldTo(innWorld, { ...start, step: 1000, players }, "ann")!
    expect(told.choices).toEqual(["cleanFirst"])
  })

  it("settles in once one player has cleaned it, without a long wait, and fixed the leak first", () => {
    const story = new Story(["ann"], innWorld)
    story.play({
      *ann(me) {
        yield* promise(me)
        yield* seeToTheLeak(me)
        yield* me.goThroughDoorTo(LAST)
        yield* me.makeUpRoom()
        yield* giveTheKey(me)
        yield* me.waitUntil("the guest has settled in", isIn("stay"))
      },
    })
    const guest = walkIn(story.state)
    expect(guest).toMatchObject({ plan: "stay", room: LAST })
    expect(stayOf(guest)).toEqual({ stars: CONFIG.stars.ready, reasons: [] })
    for (const room of OTHERS) {
      // Some may be up by then, or out.
      const guests = story.state.guests.filter((each) => each.room === room)
      expect(guests.map(({ id }) => id)).toEqual(
        sleepersOf(start, room).map(({ id }) => id),
      )
      for (const each of guests) {
        if (each.plan === "stay")
          expect(roomAt(innWorld, each.place)).toBe(room)
        expect(stayOf(each)).toEqual({ stars: CONFIG.stars.ready, reasons: [] })
      }
    }
  })

  it("doesn't wait too long for somebody new, who stops to think all the time", () => {
    const story = new Story(["ann"], innWorld)
    const think = function* (): Script {
      for (let i = 0; i < 3 * CONFIG.stepsPerSecond; i += 1) yield NO_INPUT
    }
    story.play({
      *ann(me) {
        yield* promise(me)
        yield* think()
        yield* me.goThroughDoorTo("hallway")
        yield* think()
        yield* seeToTheLeak(me)
        yield* think()
        yield* me.goThroughDoorTo(LAST)
        yield* think()
        yield* me.makeBed()
        // Others may go out meanwhile, and leave things about in theirs.
        while (outOfPlaceIn(innWorld, story.state, LAST).length > 0) {
          if (carriedBy(story.state, me.id) === undefined) yield* think()
          yield* me.putAwayNext(LAST)
        }
        yield* think()
        yield* me.goThroughDoorTo("lobby")
        yield* think()
        yield* giveTheKey(me)
        yield* me.waitUntil("the guest has settled in", isIn("stay"))
      },
    })
    expect(stayOf(walkIn(story.state))?.reasons).toEqual([])
    const [guest] = sleepersIn(story.state, LEAKING)
    expect(stayOf(guest)?.reasons).toEqual([])
  })

  it("leaves time to keep either promise about the leak: at once, or after the last room", () => {
    const { ready, leakFixedAtOnce } = CONFIG.stars
    const endings = [
      { how: "rightAway", stars: ready + leakFixedAtOnce },
      { how: "shortly", stars: ready },
    ] as const
    for (const { how, stars } of endings) {
      const story = new Story(["ann"], innWorld)
      story.play({
        *ann(me) {
          yield* promise(me)
          yield* promiseToFixIt(me, how)
          if (how === "rightAway") yield* me.fixLeak()
          yield* me.goThroughDoorTo(LAST)
          yield* me.makeUpRoom()
          if (how === "shortly") yield* me.fixLeak()
          yield* giveTheKey(me)
          yield* me.waitUntil("the guest has settled in", isIn("stay"))
        },
      })
      expect(stayOf(walkIn(story.state))?.reasons).toEqual([])
      const [guest] = sleepersIn(story.state, LEAKING)
      expect(stayOf(guest)?.stars).toBe(stars)
    }
  })

  it("settles in while a friend sees to the leak in another room", () => {
    const story = new Story(["ann", "bob"], innWorld)
    story.play({
      *ann(me) {
        yield* promise(me)
        yield* me.goThroughDoorTo(LAST)
        yield* me.makeUpRoom()
        yield* giveTheKey(me)
        yield* me.waitUntil("the guest has settled in", isIn("stay"))
      },
      *bob(me) {
        yield* me.waitUntil("there is a leak", isShoutedAbout)
        yield* me.fixLeak()
      },
    })
    // They were at it at the same time, each in their room.
    const isApart = ({ players: [ann, bob] }: GameState) =>
      roomAt(innWorld, ann.place) === LAST &&
      roomAt(innWorld, bob.place) === LEAKING &&
      bob.workIn !== undefined
    expect(story.history.some(isApart)).toBe(true)
    expect(stayOf(walkIn(story.state))?.reasons).toEqual([])
    const [guest] = sleepersIn(story.state, LEAKING)
    expect(guest.leaked).toBeGreaterThan(0)
    expect(stayOf(guest)?.reasons).toEqual([])
    expect(story.state.leaks[LEAKING]).toBe("fixed")
  })

  it.each(Object.keys(CONFIG.purposes) as PurposeId[])(
    "has a first morning in which all gets done, whoever is there: %s",
    (purpose) => {
      // Here for this is the one whose room leaks, or the walk-in.
      for (const isLeaking of [true, false]) {
        const story = new Story(["ann"], innWorld)
        const seed = Array.from({ length: 80 }, (_, each) => each).find(
          (each) =>
            createGame(innWorld, { seed: each, players: ["ann"] }).guests.some(
              (guest) =>
                guest.purpose === purpose &&
                guest.room === (isLeaking ? LEAKING : null),
            ),
        )!
        story.state = createGame(innWorld, { seed, players: ["ann"] })
        story.play({
          *ann(me) {
            yield* promise(me)
            yield* seeToTheLeak(me)
            yield* me.goThroughDoorTo(LAST)
            yield* me.makeUpRoom()
            yield* giveTheKey(me)
            yield* me.waitUntil("the guest has settled in", isIn("stay"))
            yield* me.goThroughDoorTo("lobby")
            yield* me.cleanAllMud()
          },
        })
        expect(stayOf(walkIn(story.state))).toEqual({
          ...{ stars: CONFIG.stars.ready, reasons: [] },
        })
      }
    },
  )

  it("comes back if it isn't clean, and can only wait for it", () => {
    const story = new Story(["ann"], innWorld)
    story.play({
      *ann(me) {
        yield* promise(me)
        yield* giveTheKey(me)
        yield* me.waitUntil("the guest is back", isIn("complain"))
        yield* me.meetTheGuest()
        yield* me.hear("complaint")
        yield* me.waitUntil("they ask", (state) =>
          Boolean(toldTo(innWorld, state, "ann")?.choices.length),
        )
        expect(toldTo(innWorld, story.state, "ann")!.choices).toEqual([
          "getItReady",
        ])
        yield* me.answer("getItReady")
        yield* me.hearOut("willWaitUntilReady")
        yield* me.goThroughDoorTo(LAST)
        yield* me.makeUpRoom()
        yield* me.meetTheGuest()
        yield* me.hear("asksIfReady")
        yield* me.answer("roomIsReady")
        // Whoever checks out by then may talk to her next.
        yield* me.hear("willLookAgain")
        yield* me.waitUntil("the guest has settled in", isIn("stay"))
      },
    })
    expect(walkIn(story.state)).toMatchObject({ plan: "stay", room: LAST })
  })
})
