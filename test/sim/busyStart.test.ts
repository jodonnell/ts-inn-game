import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { wrongIn } from "@/src/sim/faults"
import { NO_INPUT } from "@/src/sim/input"
import { carriedBy } from "@/src/sim/litter"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { stayOf } from "@/src/sim/stays"
import { toldTo } from "@/src/sim/talking"
import { hookOf, isAllPutAway, Story, type Person, type Script } from "./play"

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
    (guest) => guest.wasHere && guest.asleep && guest.room === room,
  )
const walkIn = ({ guests }: GameState) =>
  guests.find(({ id }) => id === WALK_IN)!

describe("the inn as a game starts", () => {
  it("has one or two people asleep in every room but the last", () => {
    const counts = OTHERS.map((room) => sleepersOf(start, room).length)
    expect(new Set(counts)).toEqual(new Set([1, 2]))
    expect(sleepersOf(start, LAST)).toEqual([])
  })

  it("has only the key of the last room on the rack", () => {
    const hung = Object.keys(start.keys).filter(
      (room) => start.keys[room] === "rack",
    )
    expect(hung).toEqual([LAST])
  })

  it("has only the last room left to clean", () => {
    expect(wrongIn(innWorld, start, LAST)).toBe("both")
    for (const room of OTHERS) {
      expect(wrongIn(innWorld, start, room)).toBeNull()
    }
  })
})

/** Hears the guest at the desk, and promises them the last room. */
function* promise(me: Person): Script {
  yield* me.meetTheGuest()
  yield* me.hear("needsRoom")
  yield* me.answer("offerRoom5")
  yield* me.hearOut("willWait")
}
function* giveTheKey(me: Person): Script {
  yield* me.goAndTap(hookOf(LAST))
  yield* me.meetTheGuest()
  yield* me.hearOut("assigned")
}
const isIn =
  (plan: string) =>
  (state: GameState): boolean =>
    walkIn(state).plan === plan

describe("the first guest", () => {
  it("can have the last room, or none", () => {
    const talk = { guest: WALK_IN, line: "needsRoom", since: 0 } as const
    const players = [{ id: "ann", place: walkIn(start).place, talk }]
    const told = toldTo(innWorld, { ...start, step: 1000, players }, "ann")!
    expect(told.choices).toEqual(["offerRoom5", "noRoomTonight"])
  })

  it("settles in once one player has cleaned it, without a long wait", () => {
    const story = new Story(["ann"], innWorld)
    story.play({
      *ann(me) {
        yield* promise(me)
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
      expect(sleepersOf(story.state, room)).toEqual(sleepersOf(start, room))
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
        yield* me.goThroughDoorTo(LAST)
        yield* think()
        yield* me.makeBed()
        while (!isAllPutAway(story.state)) {
          if (carriedBy(story.state, me.id) === undefined) yield* think()
          yield* me.putAwayNext()
        }
        yield* think()
        yield* me.goThroughDoorTo("lobby")
        yield* think()
        yield* giveTheKey(me)
        yield* me.waitUntil("the guest has settled in", isIn("stay"))
      },
    })
    expect(stayOf(walkIn(story.state))?.reasons).toEqual([])
  })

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
        yield* me.hearOut("willLookAgain")
        yield* me.waitUntil("the guest has settled in", isIn("stay"))
      },
    })
    expect(walkIn(story.state)).toMatchObject({ plan: "stay", room: LAST })
  })
})
