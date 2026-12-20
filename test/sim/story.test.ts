import { describe, expect, it } from "vitest"
import { clockAt } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { DIALOGUE } from "@/src/sim/dialogue"
import { faultsIn } from "@/src/sim/guests"
import { NO_INPUT } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { isInReach } from "@/src/sim/reach"
import { innWorld } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import {
  both,
  doorTo,
  hookOf,
  someMud,
  Story,
  theGuest,
  type Person,
  type Script,
} from "./play"

const { desk, guestRooms } = innWorld
const ROOM_1 = "room-1"
const ROOM_2 = "room-2"

const guestIn = ({ guests }: GameState): Guest => {
  expect(guests).toHaveLength(1)
  return guests[0]
}

const guestIs =
  (...plans: Guest["plan"][]) =>
  (state: GameState) =>
    plans.includes(guestIn(state).plan)

const heldByGuest = { kind: "guest", id: "soaked-guest" }
const heldBy = (id: string) => ({ kind: "player", id })
const paidFor = (room: string) => [
  { guest: "soaked-guest", room, amount: CONFIG.roomPrices[room] },
]
/** They paid for room 2, and then got back what room 1 costs less. */
const PAID_AND_MOVED = [
  ...paidFor(ROOM_2),
  { guest: "soaked-guest", room: ROOM_1, amount: -40 },
]
const contained = ({ fixtures }: GameState) => fixtures["leak-1"].done
/** The bed is made, and nothing lies on the floor. */
const isMadeUp = ({ fixtures, litter }: GameState) =>
  fixtures["bed-2"].done && !Object.values(litter).includes(true)

/** Nobody is in the middle of anything, and it can all happen again the same. */
const expectNothingHalfDone = (story: Story) => {
  const { state } = story
  for (const player of state.players) {
    // Neither talking nor holding E.
    expect(player).toEqual({ id: player.id, place: player.place })
  }
  for (const holder of Object.values(state.keys)) {
    expect(["rack", heldByGuest]).toContainEqual(holder)
  }
  for (const { work } of Object.values(state.fixtures)) expect(work).toBe(0)
  expect(state.fixtures["bed-1"].done).toBe(true)
  expect(state.mud).toEqual([])
  expect(story.replay()).toEqual(state)
}

const expectGuestSettledIn = ({ state }: Story, room: string) => {
  expect(guestIn(state)).toMatchObject({
    plan: "stay",
    room,
    place: guestRooms[room].guestDestination,
  })
  expect(faultsIn(innWorld, state, room)).toEqual([])
  expect(state.keys).toEqual({
    [ROOM_1]: "rack",
    [ROOM_2]: "rack",
    [room]: heldByGuest,
  })
}

/** Greets the waiting guest, and leaves them at the desk. */
function* promiseARoom(
  me: Person,
  offer: "offerRoom1" | "offerMaster" | "letThemChoose" = "offerRoom1",
): Script {
  yield* me.goAndTap(theGuest)
  yield* me.hear("needsRoom")
  yield* me.answer(offer)
  const { next } = DIALOGUE.needsRoom.choices.find(({ id }) => id === offer)!
  yield* me.hearOut(next)
}

/** Takes a key and gives it to the waiting guest, who sets off. */
function* giveFirstKey(me: Person, story: Story, room: string): Script {
  yield* me.goAndTap(hookOf(room))
  expect(story.state.keys[room]).toEqual(heldBy(me.id))
  expect(story.state.payments).toEqual([])
  yield* me.goAndTap(theGuest)
  expect(story.state.keys[room]).toEqual(heldByGuest)
  expect(story.state.payments).toEqual(paidFor(room))
  // They stay to say it.
  expect(guestIn(story.state).place).toEqual(desk)
  yield* me.hearOut("assigned")
}

describe("a guest given room 1", () => {
  it("settles in, and one player cleans up after them", () => {
    const story = new Story(["ann"])
    expect(clockAt(story.state.step)).toMatchObject({
      hour: 5,
      minute: 32,
      weekday: "friday",
      day: 13,
    })
    story.play({
      *ann(me) {
        yield* promiseARoom(me)
        yield* giveFirstKey(me, story, ROOM_1)
        yield* me.waitUntil("the guest has settled in", guestIs("stay"))
        expect(story.state.mud.length).toBeGreaterThan(0)

        // Beside the door a tap goes through it, and holding cleans.
        yield* me.goTo(both(doorTo(ROOM_1), someMud))
        const { mud } = story.state
        yield* me.tap()
        expect(me.self.place.map).toBe(ROOM_1)
        expect(story.state.mud).toEqual(mud)
        yield* me.goAndTap(theGuest)
        yield* me.hearOut("assigned")
        yield* me.goThroughDoorTo("hallway")

        yield* me.goTo(both(doorTo(ROOM_1), someMud))
        yield* me.cleanAllMud()
        // They came all the way from the desk.
        expect(me.self.place.map).toBe("lobby")
      },
    })
    expectGuestSettledIn(story, ROOM_1)
    expect(story.state.payments).toEqual(paidFor(ROOM_1))
    expectNothingHalfDone(story)
    // Over an hour has gone by in the inn, on the same day.
    const { hour, day } = clockAt(story.state.step)
    expect(hour).toBeGreaterThan(5)
    expect(day).toBe(13)
  })

  it("settles in while one player cleans and the other contains the leak", () => {
    const story = new Story(["ann", "bob"])
    story.play({
      *ann(me) {
        yield* promiseARoom(me)
        // Bob went off to room 2 while they talked.
        expect(story.state.players[1].place.map).toBe("hallway")
        yield* giveFirstKey(me, story, ROOM_1)
        yield* me.waitUntil("there is mud", ({ mud }) => mud.length > 0)
        yield* me.cleanAllMud()
        yield* me.waitUntil("the guest has settled in", guestIs("stay"))
        yield* me.cleanAllMud()
      },
      *bob(me) {
        yield* me.goThroughDoorTo(ROOM_2)
        yield* me.containLeak()
        yield* me.goThroughDoorTo("hallway")
        yield* me.waitUntil("the guest has settled in", guestIs("stay"))
        yield* me.cleanAllMud()
      },
    })
    expectGuestSettledIn(story, ROOM_1)
    expect(story.state.payments).toEqual(paidFor(ROOM_1))
    expect(contained(story.state)).toBe(true)
    expectNothingHalfDone(story)
  })
})

describe("a guest given another room than they were offered", () => {
  it.each([
    ["offerMaster", ROOM_1],
    ["letThemChoose", ROOM_1],
    ["offerRoom1", ROOM_2],
  ] as const)("takes it, and pays for it: %s, then %s", (offer, room) => {
    const story = new Story(["ann", "bob"])
    story.play({
      *ann(me) {
        yield* promiseARoom(me, offer)
        yield* me.goThroughDoorTo("hallway")
      },
      // The friend may not have heard what was said.
      *bob(me) {
        yield* me.waitUntil("Ann is done talking", ({ players }) =>
          players.some(({ place }) => place.map === "hallway"),
        )
        yield* giveFirstKey(me, story, room)
      },
    })
    expect(guestIn(story.state)).toMatchObject({
      ...{ plan: "walk", room, asked: offer === "letThemChoose" },
    })
  })
})

describe("a guest given room 2 while it leaks", () => {
  it("comes back, and one player moves them to room 1", () => {
    const story = new Story(["ann"])
    story.play({
      *ann(me) {
        yield* giveFirstKey(me, story, ROOM_2)
        yield* me.waitUntil("the guest sees the leak", guestIs("inspect"))
        yield* me.waitUntil("the guest is back", guestIs("complain"))
        expect(guestIn(story.state).place).toEqual(desk)
        yield* me.goAndTap(theGuest)
        yield* me.hearOut("complaint")
        expect(story.state.keys[ROOM_2]).toEqual(heldByGuest)

        yield* me.goAndTap(hookOf(ROOM_1))
        // Beside the guest a tap talks to them, and holding cleans.
        yield* me.goTo(both(theGuest, someMud))
        const patch = interactionsOf(innWorld, story.state, me.self, CONFIG)
        const isThere = ({ mud }: GameState) =>
          mud.some(({ id }) => id === patch.hold?.id)
        yield* me.holdUntil("it is clean", (state) => !isThere(state))
        expect(me.self.talk).toBeUndefined()
        expect(story.state.keys[ROOM_1]).toEqual(heldBy("ann"))

        yield* me.goAndTap(theGuest)
        expect(story.state.keys).toEqual({
          [ROOM_1]: heldByGuest,
          [ROOM_2]: "rack",
        })
        yield* me.hearOut("reassigned")
        yield* me.waitUntil("the guest has settled in", guestIs("stay"))

        yield* me.goThroughDoorTo(ROOM_2)
        yield* me.containLeak()
        yield* me.goThroughDoorTo("hallway")
        yield* me.cleanAllMud()
      },
    })
    expectGuestSettledIn(story, ROOM_1)
    expect(guestIn(story.state).moved).toBe(true)
    expect(story.state.payments).toEqual(PAID_AND_MOVED)
    expect(contained(story.state)).toBe(true)
    expectNothingHalfDone(story)
  })

  it("is heard by one player while the other fetches the key to room 1", () => {
    const story = new Story(["ann", "bob"])
    story.play({
      *ann(me) {
        yield* giveFirstKey(me, story, ROOM_2)
        yield* me.waitUntil("the guest is back", guestIs("complain"))
        yield* me.goAndTap(theGuest)
        yield* me.hear("complaint")
        yield* me.waitUntil(
          "Bob has the key",
          ({ keys }) => keys[ROOM_1] !== "rack",
        )
        yield* me.hearOut("complaint")
        // Keys can't be passed on, so Bob gives it to the guest himself.
        yield* me.waitUntil("they are out of the way", ({ guests }) =>
          guests.every(({ place }) => place.map !== "lobby"),
        )
        yield* me.goThroughDoorTo(ROOM_2)
        yield* me.containLeak()
        yield* me.goThroughDoorTo("hallway")
        yield* me.cleanAllMud()
      },
      *bob(me) {
        yield* me.waitUntil("Ann hears the complaint", ({ players }) =>
          players.some(({ talk }) => talk?.line === "complaint"),
        )
        yield* me.goAndTap(hookOf(ROOM_1))
        expect(story.state.keys[ROOM_1]).toEqual(heldBy("bob"))
        yield* me.waitUntil("Ann is done talking", ({ players }) =>
          players.every(({ talk }) => !talk),
        )
        yield* me.goAndTap(theGuest)
        yield* me.hearOut("reassigned")
        yield* me.waitUntil("the guest has settled in", guestIs("stay"))
        yield* me.cleanAllMud()
      },
    })
    expectGuestSettledIn(story, ROOM_1)
    expect(story.state.payments).toEqual(PAID_AND_MOVED)
    expect(contained(story.state)).toBe(true)
    expectNothingHalfDone(story)
  })
})

describe("a friend who never comes back", () => {
  it("doesn't keep the only key that is left from the guest", () => {
    const story = new Story(["ann", "bob"])
    const minute = story.state.step + 60 * CONFIG.stepsPerSecond
    story.play({
      *ann(me) {
        yield* giveFirstKey(me, story, ROOM_2)
        yield* me.waitUntil("the guest is back", guestIs("complain"))
        yield* me.goAndTap(theGuest)
        yield* me.hearOut("complaint")
        // Bob has the only one that would help.
        expect(story.state.keys[ROOM_1]).toEqual(heldBy("bob"))
        yield* me.waitUntil(
          "the key is back",
          ({ keys }) => keys[ROOM_1] === "rack",
        )
        yield* me.goAndTap(hookOf(ROOM_1))
        yield* me.goAndTap(theGuest)
        yield* me.hearOut("reassigned")
        yield* me.waitUntil("the guest has settled in", guestIs("stay"))
        yield* me.cleanAllMud()
      },
      *bob(me) {
        yield* me.goAndTap(hookOf(ROOM_1))
        while (story.state.step < minute) {
          yield { ...NO_INPUT, away: "briefly" }
        }
        // For as long as Ann plays on
        while (guestIn(story.state).plan !== "stay" || story.state.mud.length) {
          yield { ...NO_INPUT, away: "forGood" }
        }
      },
    })
    expectGuestSettledIn(story, ROOM_1)
    expect(story.state.payments).toEqual(PAID_AND_MOVED)
    expectNothingHalfDone(story)
  })
})

describe("a guest given room 2 with its leak contained", () => {
  it("settles in, after one player makes it up while they wait", () => {
    const story = new Story(["ann"])
    story.play({
      *ann(me) {
        yield* promiseARoom(me, "offerMaster")
        yield* me.goThroughDoorTo(ROOM_2)
        yield* me.containLeak()
        yield* me.makeBed()
        yield* me.pickUpAll()
        expect(guestIn(story.state)).toMatchObject({
          plan: "wait",
          place: desk,
        })
        yield* me.goThroughDoorTo("hallway")
        yield* giveFirstKey(me, story, ROOM_2)
        yield* me.waitUntil("the guest has settled in", guestIs("stay"))
        yield* me.cleanAllMud()
      },
    })
    expectGuestSettledIn(story, ROOM_2)
    expect(story.state.payments).toEqual(paidFor(ROOM_2))
    expectNothingHalfDone(story)
  })

  /**
   * Bob has made up room 2 and waits just inside it, and goes to contain the leak
   * as Ann takes the key from the rack. She comes to the rack from the hallway.
   * `thenAnn` says what she does once the guest has the key.
   */
  const raceTheGuest = (story: Story, thenAnn: (me: Person) => Script) =>
    story.play({
      *ann(me) {
        yield* me.goTo(doorTo(ROOM_2))
        yield* me.waitUntil(
          "Bob is ready",
          (state) =>
            isMadeUp(state) &&
            isInReach(
              state.players[1].place,
              innWorld.maps[ROOM_2].doors[0],
              CONFIG,
            ),
        )
        yield* giveFirstKey(me, story, ROOM_2)
        yield* thenAnn(me)
      },
      *bob(me) {
        yield* me.goThroughDoorTo(ROOM_2)
        yield* me.makeBed()
        yield* me.pickUpAll()
        yield* me.goTo(doorTo("hallway"))
        yield* me.waitUntil(
          "Ann takes the key",
          ({ keys }) => keys[ROOM_2] !== "rack",
        )
        yield* me.containLeak()
      },
    })

  it("settles in, if two contain it together before they give up", () => {
    const story = new Story(["ann", "bob"])
    raceTheGuest(story, function* (me) {
      yield* me.goThroughDoorTo(ROOM_2)
      yield* me.containLeak()
    })
    expect(contained(story.state)).toBe(true)
    expect(guestIn(story.state).plan).toBe("stay")
    // The guest was already looking at it.
    const looked = story.history.map((state) => guestIn(state).looked)
    expect(Math.max(...looked)).toBeGreaterThan(0)

    story.play({
      *ann(me) {
        yield* me.goThroughDoorTo("hallway")
        yield* me.cleanAllMud()
      },
      *bob(me) {
        yield* me.goThroughDoorTo("hallway")
        yield* me.cleanAllMud()
      },
    })
    expectGuestSettledIn(story, ROOM_2)
    expect(guestIn(story.state).moved).toBe(false)
    expect(story.state.payments).toEqual(paidFor(ROOM_2))
    expectNothingHalfDone(story)
  })

  /** Gives the guest who has come back the key to room 1, and cleans up. */
  function* makeUpForIt(me: Person, story: Story): Script {
    yield* me.waitUntil("the guest is back", guestIs("complain"))
    // They complain even if the leak has been contained since they left it.
    yield* me.goAndTap(theGuest)
    yield* me.hearOut("complaint")
    yield* me.goAndTap(hookOf(ROOM_1))
    yield* me.goAndTap(theGuest)
    yield* me.hearOut("reassigned")
    yield* me.waitUntil("the guest has settled in", guestIs("stay"))
    yield* me.cleanAllMud()
    expectGuestSettledIn(story, ROOM_1)
  }

  it("comes back, if one of two contains it without the other's help", () => {
    const story = new Story(["ann", "bob"])
    raceTheGuest(story, (me) => makeUpForIt(me, story))
    expect(contained(story.state)).toBe(true)
    expect(story.state.payments).toEqual(PAID_AND_MOVED)
    story.play({ bob: (me) => me.goThroughDoorTo("hallway") })
    expectNothingHalfDone(story)
  })

  it("comes back, if a player alone starts on it after giving the key", () => {
    const story = new Story(["ann"])
    story.play({
      *ann(me) {
        yield* giveFirstKey(me, story, ROOM_2)
        yield* me.goThroughDoorTo(ROOM_2)
        yield* me.containLeak()
        expect(guestIn(story.state).plan).not.toBe("stay")
        yield* me.goThroughDoorTo("hallway")
        yield* makeUpForIt(me, story)
      },
    })
    expect(contained(story.state)).toBe(true)
    expect(story.state.payments).toEqual(PAID_AND_MOVED)
    expectNothingHalfDone(story)
  })
})

describe("making up room 2", () => {
  const secondsFor = (story: Story) => {
    const steps = [
      story.history.findIndex(({ players }) =>
        players.some(({ place }) => place.map === ROOM_2),
      ),
      story.history.findIndex(isMadeUp),
    ]
    expect(steps).not.toContain(-1)
    return (steps[1] - steps[0]) / CONFIG.stepsPerSecond
  }

  it("takes one player who knows where everything is 10 seconds, and two 7", () => {
    const alone = new Story(["ann"])
    alone.play({
      *ann(me) {
        yield* me.goThroughDoorTo(ROOM_2)
        yield* me.makeBed()
        yield* me.pickUpAll()
      },
    })
    expect(Math.round(secondsFor(alone))).toBe(10)

    const together = new Story(["ann", "bob"])
    together.play({
      *ann(me) {
        yield* me.goThroughDoorTo(ROOM_2)
        yield* me.makeBed()
      },
      *bob(me) {
        yield* me.goThroughDoorTo(ROOM_2)
        yield* me.pickUpAll()
      },
    })
    expect(Math.round(secondsFor(together))).toBe(7)
  })
})

describe("a guest who is turned away", () => {
  /** Says there is no room, and the guest goes. */
  function* refuse(me: Person, story: Story): Script {
    yield* me.goAndTap(theGuest)
    yield* me.hear("needsRoom")
    yield* me.answer("noRoomTonight")
    // They are still there to say goodbye.
    expect(guestIn(story.state).plan).toBe("wait")
    yield* me.hearOut("turnedAway")
    expect(story.state.guests).toEqual([])
  }

  const expectAsIfNeverHere = (story: Story) => {
    expect(story.state.guests).toEqual([])
    expect(story.state.payments).toEqual([])
    expect(story.state.keys).toEqual({ [ROOM_1]: "rack", [ROOM_2]: "rack" })
    expectNothingHalfDone(story)
  }

  it("goes without a key or paying, after one player looks at room 2", () => {
    const story = new Story(["ann"])
    story.play({
      *ann(me) {
        yield* promiseARoom(me)
        yield* me.goThroughDoorTo(ROOM_2)
        yield* me.goThroughDoorTo("hallway")
        yield* refuse(me, story)
      },
    })
    expect(contained(story.state)).toBe(false)
    expectAsIfNeverHere(story)
  })

  it("goes while the other player has a key for them, who puts it back", () => {
    const story = new Story(["ann", "bob"])
    story.play({
      *ann(me) {
        yield* me.waitUntil(
          "Bob has a key",
          ({ keys }) => keys[ROOM_2] !== "rack",
        )
        yield* refuse(me, story)
      },
      *bob(me) {
        yield* me.goAndTap(hookOf(ROOM_2))
        yield* me.goThroughDoorTo(ROOM_2)
        yield* me.waitUntil("the guest goes", ({ guests }) => !guests.length)
        expect(story.state.keys[ROOM_2]).toEqual(heldBy("bob"))
        yield* me.containLeak()
        yield* me.goThroughDoorTo("hallway")
        yield* me.goAndTap(hookOf(ROOM_2))
      },
    })
    expect(contained(story.state)).toBe(true)
    expectAsIfNeverHere(story)
  })
})
