import { anyGuestOf } from "../ui/inn"
import { describe, expect, it } from "vitest"
import { clockAt } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { DIALOGUE } from "@/src/sim/dialogue"
import { faultsIn } from "@/src/sim/faults"
import { NO_INPUT } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { carriedBy } from "@/src/sim/litter"
import { patienceOf } from "@/src/sim/personalities"
import { quietInn } from "../quietInn"
import type { GameState, Guest } from "@/src/sim/state"
import { stayOf } from "@/src/sim/stays"
import { toldTo } from "@/src/sim/talking"
import { tick } from "@/src/sim/tick"
import { middleOf, roomAt, type Place } from "@/src/sim/world"
import {
  aBin,
  both,
  doorTo,
  hookOf,
  isAllPutAway,
  itsBed,
  itsRail,
  someMud,
  Story,
  theGuest,
  thing,
  type Person,
  type Script,
} from "./play"
import { isInBed } from "@/src/sim/beds"
import { isInBedOf } from "../places"
import { askedAt } from "./heard"
import { withoutSally } from "./withoutSally"
import { withLowFire } from "./states"
import { NO_TROUBLE, NOBODY_COMES, PILE_UP_OVER } from "./saturday"
import { wellKept } from "../dusted"

const innWorld = wellKept(quietInn)

const { desk, guestRooms } = innWorld
const ROOM_3 = "room-3"
const ROOM_1 = "room-1"
const ROOM_5 = "room-5"

/** The room of the inn that a place is in. */
const roomOf = (place: Place) => roomAt(innWorld, place)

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
/** Every key on the rack */
const ALL_HUNG = Object.fromEntries(
  Object.keys(guestRooms).map((room) => [room, "rack"]),
)
/** The bed is made, and nothing lies on the floor. */
const isMadeUp = (state: GameState) =>
  state.fixtures["bed-1"].done && isAllPutAway(state)

/** How much mud is on the lobby's floor. */
const muddied = ({ mud }: GameState) =>
  mud.filter((patch) => roomAt(innWorld, middleOf(patch)) === "lobby").length

/**
 * A story whose guest is one of the few who leave a patch of mud in the hallway,
 * near the end of their way.
 */
const storyWithMudInHall = (ids: readonly string[]) => {
  const story = new Story(ids)
  const [guest] = story.state.guests
  const hallMud = CONFIG.hallMud.along.to - 1
  story.state = { ...story.state, guests: [{ ...guest, hallMud }] }
  story.history[0] = story.state
  return story
}
/** A story whose guest isn't the first, and may be offered any room, or none. */
const storyOfAnother = (ids: readonly string[]) => {
  const story = new Story(ids)
  const guests = [anyGuestOf(story.state)]
  story.state = withLowFire({ ...story.state, guests })
  story.history[0] = story.state
  return story
}
/** How much mud is on the hallway's floor. */
const muddiedHall = ({ mud }: GameState) =>
  mud.filter((patch) => roomAt(innWorld, middleOf(patch)) === "hallway").length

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
  expect(state.fixtures["bed-3"].done).toBe(true)
  expect(state.mud).toEqual([])
  // They pay as they check out.
  expect(state.payments).toEqual([])
  expect(story.replay()).toEqual(state)
}

const expectGuestSettledIn = ({ state }: Story, room: string) => {
  const guest = guestIn(state)
  expect(guest).toMatchObject({ plan: "stay", room })
  // Asleep, unless it has got late or someone woke them
  expect(guest).toSatisfy(isInBed)
  expect(guest.place).toSatisfy(isInBedOf(room, innWorld))
  expect(faultsIn(innWorld, state, room)).toEqual([])
  expect(state.keys).toEqual({ ...ALL_HUNG, [room]: heldByGuest })
}

/** Whether somebody is talking to the guest. */
const isAsked = ({ players }: GameState) => players.some(({ talk }) => talk)

/** Whether the guest has been answered, and has nothing more to ask. */
const isAnswered = (state: GameState) => guestIn(state).answer === "given"

/**
 * Is asked by the waiting guest, who speaks first, and leaves them at the
 * desk.
 */
function* promiseARoom(
  me: Person,
  offer:
    | "cleanFirst"
    | "offerRoom5"
    | "offerMaster"
    | "letThemChoose" = "cleanFirst",
): Script {
  yield* me.meetTheGuest()
  yield* me.hear("needsRoom")
  yield* me.answer(offer)
  const { next } = DIALOGUE.needsRoom.choices.find(({ id }) => id === offer)!
  yield* me.hearOut(next)
}

/**
 * Hears what was wrong, or, from a guest who was answered before, whether their
 * room is ready yet, and gives this answer.
 */
function* answerComplaint(
  me: Person,
  choice: "getItReady" | "roomIsReady" | "offerOther",
  heard: "complaint" | "asksIfReady" = "complaint",
): Script {
  yield* me.hear(heard)
  yield* me.answer(choice)
  const { next } = DIALOGUE[heard].choices.find(({ id }) => id === choice)!
  yield* me.hearOut(next)
}

/** Takes a key and gives it to the waiting guest, who sets off. */
function* giveFirstKey(me: Person, story: Story, room: string): Script {
  yield* me.goAndTap(hookOf(room))
  expect(story.state.keys[room]).toEqual(heldBy(me.id))
  yield* me.meetTheGuest()
  const { id } = guestIn(story.state)
  expect(story.state.keys[room]).toEqual({ kind: "guest", id })
  // They stay to say it.
  expect(guestIn(story.state).place).toEqual(desk)
  yield* me.hearOut("assigned")
}

describe("a guest given room 3", () => {
  it("settles in, and one player cleans up after them", () => {
    const story = storyWithMudInHall(["ann"])
    expect(clockAt(story.state.step)).toMatchObject({
      hour: 5,
      minute: 32,
      weekday: "friday",
      day: 13,
    })
    const tracked = muddied(story.state)
    story.play({
      *ann(me) {
        yield* promiseARoom(me)
        yield* giveFirstKey(me, story, ROOM_3)
        yield* me.waitUntil("the guest has settled in", guestIs("stay"))
        // They left no more in the lobby, but one patch in the hallway.
        expect(muddied(story.state)).toBe(tracked)
        expect(muddiedHall(story.state)).toBe(1)

        // Beside the door a tap opens it, which the guest shut behind them,
        // and holding cleans.
        yield* me.goTo(both(doorTo(ROOM_3), someMud))
        const { mud } = story.state
        expect(story.state.doors["hallway/room-3"]).toBe(false)
        yield* me.tap()
        expect(story.state.doors["hallway/room-3"]).toBe(true)
        expect(roomOf(me.self.place)).toBe("hallway")
        expect(story.state.mud).toEqual(mud)
        yield* me.goThroughDoorTo(ROOM_3)
        // They are in bed by now, and can't be talked to.
        expect(guestIn(story.state)).toSatisfy(isInBed)
        expect(guestIn(story.state).disturbed).toBe(true)
        yield* me.goThroughDoorTo("hallway")

        yield* me.goTo(both(doorTo(ROOM_3), someMud))
        const from = story.state.step
        yield* me.cleanAllMud()
        const cleanedIn = story.history
          .slice(from)
          .map(({ players: [ann] }) => roomOf(ann.place))
        expect(cleanedIn).toContain("lobby")
      },
    })
    expectGuestSettledIn(story, ROOM_3)
    expectNothingHalfDone(story)
    // Over an hour has gone by in the inn, on the same day.
    const { hour, day } = clockAt(story.state.step)
    expect(hour).toBeGreaterThan(5)
    expect(day).toBe(13)
  })

  it("settles in while one player cleans and the other makes up room 1", () => {
    const story = storyWithMudInHall(["ann", "bob"])
    story.play({
      *ann(me) {
        yield* promiseARoom(me)
        // Bob went off to room 1 while they talked.
        expect(roomOf(story.state.players[1].place)).not.toBe("lobby")
        yield* giveFirstKey(me, story, ROOM_3)
        yield* me.waitUntil(
          "there is mud in the hallway",
          (state) => muddiedHall(state) > 0,
        )
        yield* me.cleanAllMud()
        yield* me.waitUntil("the guest has settled in", guestIs("stay"))
        yield* me.cleanAllMud()
      },
      *bob(me) {
        yield* me.goThroughDoorTo(ROOM_1)
        yield* me.makeUpRoom()
        yield* me.goThroughDoorTo("hallway")
        yield* me.waitUntil("the guest has settled in", guestIs("stay"))
        yield* me.cleanAllMud()
      },
    })
    expectGuestSettledIn(story, ROOM_3)
    expect(isMadeUp(story.state)).toBe(true)
    expectNothingHalfDone(story)
  })
})

// Built like room 3, north of the hallway and south of it
describe.each([ROOM_5, "room-2", "room-4"])("a guest given %s", (room) => {
  it("settles in there, from one player alone", () => {
    const story = new Story(["ann"])
    story.play({
      *ann(me) {
        yield* promiseARoom(me)
        yield* giveFirstKey(me, story, room)
        yield* me.waitUntil("the guest has settled in", guestIs("stay"))
        yield* me.cleanAllMud()
      },
    })
    expectGuestSettledIn(story, room)
    expectNothingHalfDone(story)
  })

  it("settles in there while the other player makes up room 1", () => {
    const story = new Story(["ann", "bob"])
    story.play({
      *ann(me) {
        yield* promiseARoom(me)
        yield* giveFirstKey(me, story, room)
        yield* me.waitUntil("the guest has settled in", guestIs("stay"))
        yield* me.cleanAllMud()
      },
      *bob(me) {
        yield* me.goThroughDoorTo(ROOM_1)
        yield* me.makeUpRoom()
        yield* me.goThroughDoorTo("hallway")
        yield* me.waitUntil("the guest has settled in", guestIs("stay"))
        yield* me.cleanAllMud()
      },
    })
    expectGuestSettledIn(story, room)
    expect(isMadeUp(story.state)).toBe(true)
    expectNothingHalfDone(story)
  })
})

describe("a guest given another room than they were offered", () => {
  it.each([
    ["offerMaster", ROOM_3],
    ["letThemChoose", ROOM_3],
    ["offerRoom5", ROOM_1],
  ] as const)("takes it: %s, then %s", (offer, room) => {
    const story = storyOfAnother(["ann", "bob"])
    story.play({
      *ann(me) {
        yield* promiseARoom(me, offer)
        yield* me.goThroughDoorTo("hallway")
      },
      // The friend may not have heard what was said.
      *bob(me) {
        yield* me.waitUntil("Ann is done talking", ({ players }) =>
          players.some(({ place }) => roomOf(place) === "hallway"),
        )
        yield* giveFirstKey(me, story, room)
      },
    })
    expect(guestIn(story.state)).toMatchObject({
      ...{ plan: "walk", room, asked: offer === "letThemChoose" },
    })
  })
})

describe("a guest given room 1 before it is made up", () => {
  it("comes back, and one player moves them to room 3", () => {
    const story = new Story(["ann"])
    story.play({
      *ann(me) {
        yield* giveFirstKey(me, story, ROOM_1)
        yield* me.waitUntil("the guest sees the room", guestIs("inspect"))
        yield* me.waitUntil("the guest is back", guestIs("complain"))
        expect(guestIn(story.state).place).toEqual(desk)
        yield* me.meetTheGuest()
        yield* answerComplaint(me, "offerOther")
        expect(story.state.keys[ROOM_1]).toEqual(heldByGuest)

        yield* me.goAndTap(hookOf(ROOM_3))
        // Beside the guest a tap talks to them, and holding cleans.
        yield* me.goTo(both(theGuest, someMud))
        const patch = interactionsOf(innWorld, story.state, me.self, CONFIG)
        const isThere = ({ mud }: GameState) =>
          mud.some(({ id }) => id === patch.hold?.id)
        yield* me.holdUntil("it is clean", (state) => !isThere(state))
        expect(me.self.talk).toBeUndefined()
        expect(story.state.keys[ROOM_3]).toEqual(heldBy("ann"))

        yield* me.meetTheGuest()
        expect(story.state.keys).toEqual({ ...ALL_HUNG, [ROOM_3]: heldByGuest })
        yield* me.hearOut("reassigned")
        yield* me.waitUntil("the guest has settled in", guestIs("stay"))

        yield* me.goThroughDoorTo(ROOM_1)
        yield* me.makeUpRoom()
        yield* me.goThroughDoorTo("hallway")
        yield* me.cleanAllMud()
      },
    })
    expectGuestSettledIn(story, ROOM_3)
    expect(guestIn(story.state).moved).toBe(true)
    expect(isMadeUp(story.state)).toBe(true)
    expectNothingHalfDone(story)
  })

  it("is heard by one player while the other fetches the key to room 3", () => {
    const story = new Story(["ann", "bob"])
    story.play({
      *ann(me) {
        yield* giveFirstKey(me, story, ROOM_1)
        yield* me.waitUntil("the guest is back", guestIs("complain"))
        yield* me.meetTheGuest()
        yield* me.hear("complaint")
        yield* me.waitUntil(
          "Bob has the key",
          ({ keys }) => keys[ROOM_3] !== "rack",
        )
        yield* answerComplaint(me, "offerOther")
        // Keys can't be passed on, so Bob gives it to the guest himself.
        yield* me.waitUntil("they are out of the way", ({ guests }) =>
          guests.every(({ place }) => roomOf(place) !== "lobby"),
        )
        yield* me.goThroughDoorTo(ROOM_1)
        yield* me.makeUpRoom()
        yield* me.goThroughDoorTo("hallway")
        yield* me.cleanAllMud()
      },
      *bob(me) {
        yield* me.waitUntil("Ann hears the complaint", ({ players }) =>
          players.some(({ talk }) => talk?.line === "complaint"),
        )
        yield* me.goAndTap(hookOf(ROOM_3))
        expect(story.state.keys[ROOM_3]).toEqual(heldBy("bob"))
        yield* me.waitUntil("Ann is done talking", ({ players }) =>
          players.every(({ talk }) => !talk),
        )
        yield* me.meetTheGuest()
        yield* me.hearOut("reassigned")
        yield* me.waitUntil("the guest has settled in", guestIs("stay"))
        yield* me.cleanAllMud()
      },
    })
    expectGuestSettledIn(story, ROOM_3)
    expect(isMadeUp(story.state)).toBe(true)
    expectNothingHalfDone(story)
  })
})

describe("a guest sent back to room 1 once it is made up", () => {
  /** Gives them the key too early, and has them back at the desk. */
  function* letDown(me: Person, story: Story): Script {
    yield* giveFirstKey(me, story, ROOM_1)
    yield* me.waitUntil("the guest is back", guestIs("complain"))
  }
  /** Past the guest, who could otherwise be in front of the door. */
  const isBobThere = ({ players }: GameState) =>
    roomOf(players[1].place) === ROOM_1
  /** Tells a guest who was answered before that their room is ready now. */
  function* sendBack(me: Person): Script {
    yield* me.meetTheGuest()
    yield* answerComplaint(me, "roomIsReady", "asksIfReady")
  }
  const expectAllWell = (story: Story) => {
    expectGuestSettledIn(story, ROOM_1)
    expect(guestIn(story.state)).toMatchObject({ moved: false, wrong: "both" })
    expectNothingHalfDone(story)
  }

  it("settles in, after one player heard what was wrong and saw to it", () => {
    const story = new Story(["ann"])
    story.play({
      *ann(me) {
        yield* letDown(me, story)
        yield* me.meetTheGuest()
        yield* answerComplaint(me, "getItReady")
        yield* me.goThroughDoorTo(ROOM_1)
        yield* me.makeUpRoom()
        expect(guestIn(story.state)).toMatchObject({
          ...{ plan: "complain", place: desk },
        })
        yield* sendBack(me)
        yield* me.waitUntil("the guest has settled in", guestIs("stay"))
        yield* me.cleanAllMud()
      },
    })
    expectAllWell(story)
  })

  it("can be told as soon as a friend is done, in the same conversation", () => {
    const story = new Story(["ann", "bob"])
    story.play({
      *ann(me) {
        yield* me.waitUntil("Bob is there", isBobThere)
        yield* letDown(me, story)
        yield* me.meetTheGuest()
        yield* me.hear("complaint")
        expect(isMadeUp(story.state)).toBe(false)
        // An answer that isn't there yet does nothing.
        yield* me.answer("roomIsReady")
        expect(me.self.talk?.line).toBe("complaint")
        yield* me.waitUntil("Bob is done", isMadeUp)
        yield* answerComplaint(me, "roomIsReady")
        yield* me.waitUntil("the guest has settled in", guestIs("stay"))
        yield* me.cleanAllMud()
      },
      *bob(me) {
        // The guest asks him as he passes.
        yield* promiseARoom(me)
        yield* me.goThroughDoorTo(ROOM_1)
        yield* me.waitUntil("Ann hears the complaint", ({ players }) =>
          players.some(({ talk }) => talk?.line === "complaint"),
        )
        yield* me.makeUpRoom()
      },
    })
    expectAllWell(story)
  })

  it("goes there though a friend has the other key, who hangs it back", () => {
    const story = new Story(["ann", "bob"])
    story.play({
      *ann(me) {
        yield* letDown(me, story)
        yield* me.meetTheGuest()
        // Bob could still bring it.
        yield* answerComplaint(me, "offerOther")
        yield* me.goThroughDoorTo(ROOM_1)
        yield* me.makeUpRoom()
        yield* sendBack(me)
        yield* me.waitUntil("the guest has settled in", guestIs("stay"))
        yield* me.cleanAllMud()
      },
      *bob(me) {
        yield* me.goAndTap(hookOf(ROOM_3))
        yield* me.waitUntil("the guest is back", guestIs("complain"))
        yield* me.waitUntil("the guest goes back", (state) => {
          return guestIn(state).wrong !== null && guestIs("walk")(state)
        })
        // It is too late to give it to them now.
        expect(story.state.keys[ROOM_3]).toEqual(heldBy("bob"))
        yield* me.goAndTap(hookOf(ROOM_3))
      },
    })
    expectAllWell(story)
  })

  it("goes there after all, if the key to room 3 is hung back", () => {
    const story = new Story(["ann"])
    story.play({
      *ann(me) {
        yield* letDown(me, story)
        // They complain to her before she can go.
        yield* me.meetTheGuest()
        yield* answerComplaint(me, "getItReady")
        yield* me.goThroughDoorTo(ROOM_1)
        yield* me.makeUpRoom()
        yield* me.goAndTap(hookOf(ROOM_3))
        yield* me.goAndTap(hookOf(ROOM_3))
        yield* sendBack(me)
        yield* me.waitUntil("the guest has settled in", guestIs("stay"))
        yield* me.cleanAllMud()
      },
    })
    expectAllWell(story)
  })

  it("waits for another to tell them, if who did so drops out", () => {
    const story = new Story(["ann", "bob"])
    const isSaying =
      (line: string) =>
      ({ players }: GameState) =>
        players.some(({ talk }) => talk?.line === line)
    let isAnnGone = false
    story.play({
      *ann(me) {
        yield* me.waitUntil("Bob is there", isBobThere)
        yield* letDown(me, story)
        yield* me.waitUntil("Bob is done", isMadeUp)
        yield* me.meetTheGuest()
        yield* me.hear("complaint")
        yield* me.answer("roomIsReady")
        yield* me.waitUntil("they have heard", isSaying("willLookAgain"))
        isAnnGone = true
        while (guestIn(story.state).plan !== "stay")
          yield { ...NO_INPUT, away: "briefly" }
        yield* me.cleanAllMud()
      },
      *bob(me) {
        yield* promiseARoom(me)
        yield* me.goThroughDoorTo(ROOM_1)
        yield* me.waitUntil("the guest has given up", guestIs("complain"))
        yield* me.makeUpRoom()
        yield* me.waitUntil("Ann is gone", () => isAnnGone)
        yield* me.waitUntil("they are free", (state) => {
          return !isSaying("willLookAgain")(state)
        })
        expect(guestIn(story.state).plan).toBe("complain")
        yield* sendBack(me)
      },
    })
    expectAllWell(story)
  })

  it("is still there to be told after hours, with nothing new but a long wait", () => {
    const story = new Story(["ann"])
    story.play({ ann: (me) => letDown(me, story) })
    const before = {
      ...{ ...story.state, ...NOBODY_COMES },
      ...{ ...PILE_UP_OVER, ...NO_TROUBLE },
    }
    story.state = before
    const alone = withoutSally(innWorld)
    for (let i = 0; i < 4 * 60 * 60 * CONFIG.stepsPerSecond; i += 1)
      story.state = tick(alone, story.state, {})
    const { step, random } = story.state
    const waited = CONFIG.longWaitSteps
    const guest = guestIn(before)
    // They have moved up from the bell for somebody who has reserved a room.
    const place = { ...guest.place, x: guest.place.x + CONFIG.guestSize }
    const guests = [{ ...guest, waited, place }]
    // Nobody was there who could have called on the phone. Ann has gone to bed at the
    // end of the day, the power has been out and
    // come back, the wind has been in the lobby, and somebody for the reserved room. The bank
    // has written, as nobody has paid it.
    const { phone, maid, players, power, ...others } = story.state
    const { doors, mud, fire, wind, visit, stories } = others
    expect(phone).toMatchObject({ calls: [] })
    // Nor does it matter whether Sally's day has begun.
    expect(story.state).toEqual({
      ...{ ...before, step, random, guests, phone, maid, players, power },
      ...{ doors, mud, fire, wind, visit, stories, pileUp: undefined },
    })
    const [ann] = before.players
    // Just asked, so its answers show.
    const since = step - askedAt("complaint", 0)
    const talk = { guest: "soaked-guest", line: "complaint", since } as const
    const state = { ...story.state, players: [{ ...ann, talk }] }
    expect(toldTo(innWorld, state, "ann")?.choices).toEqual([
      ...["getItReady", "offerOther"],
    ])
    // Eight days step by step
  }, 60_000)

  it("looks again, and complains of what is wrong then", () => {
    const story = new Story(["ann"])
    story.play({
      *ann(me) {
        yield* letDown(me, story)
        // They complain to her before she can go.
        yield* me.meetTheGuest()
        yield* answerComplaint(me, "getItReady")
        yield* me.goThroughDoorTo(ROOM_1)
        yield* me.makeUpRoom()
        yield* sendBack(me)
      },
    })
    // Nothing in the game can do this yet.
    const { x, y } = innWorld.rooms[ROOM_1].litter.find(
      ({ id }) => id === "tray-1",
    )!
    const tray = { kind: "floor", x, y } as const
    const litter = { ...story.state.litter, "tray-1": tray }
    let state: GameState = { ...story.state, litter }
    for (let i = 0; i < 60 * CONFIG.stepsPerSecond; i += 1)
      state = tick(innWorld, state, {})
    expect(guestIn(state)).toMatchObject({
      ...{ plan: "complain", wrong: "floor", room: ROOM_1, place: desk },
    })
    expect(state.keys[ROOM_1]).toEqual(heldByGuest)
  })
})

describe("a friend who never comes back", () => {
  it("doesn't keep the only key that is left from the guest", () => {
    const story = new Story(["ann", "bob"])
    const minute = story.state.step + 60 * CONFIG.stepsPerSecond
    story.play({
      *ann(me) {
        yield* giveFirstKey(me, story, ROOM_1)
        yield* me.waitUntil("the guest is back", guestIs("complain"))
        yield* me.meetTheGuest()
        yield* answerComplaint(me, "offerOther")
        // Bob has the only one that would help.
        expect(story.state.keys[ROOM_3]).toEqual(heldBy("bob"))
        yield* me.waitUntil(
          "the key is back",
          ({ keys }) => keys[ROOM_3] === "rack",
        )
        yield* me.goAndTap(hookOf(ROOM_3))
        yield* me.meetTheGuest()
        yield* me.hearOut("reassigned")
        yield* me.waitUntil("the guest has settled in", guestIs("stay"))
        yield* me.cleanAllMud()
      },
      *bob(me) {
        yield* me.goAndTap(hookOf(ROOM_3))
        while (story.state.step < minute) {
          yield { ...NO_INPUT, away: "briefly" }
        }
        // For as long as Ann plays on
        while (guestIn(story.state).plan !== "stay" || story.state.mud.length) {
          yield { ...NO_INPUT, away: "forGood" }
        }
      },
    })
    expectGuestSettledIn(story, ROOM_3)
    expectNothingHalfDone(story)
  })
})

describe("a guest given room 1 once it is made up", () => {
  it("settles in, after one player makes it up while they wait", () => {
    const story = new Story(["ann"])
    story.play({
      *ann(me) {
        yield* promiseARoom(me)
        yield* me.goThroughDoorTo(ROOM_1)
        yield* me.makeUpRoom()
        expect(guestIn(story.state)).toMatchObject({
          plan: "wait",
          place: desk,
        })
        yield* me.goThroughDoorTo("hallway")
        yield* giveFirstKey(me, story, ROOM_1)
        yield* me.waitUntil("the guest has settled in", guestIs("stay"))
        yield* me.cleanAllMud()
      },
    })
    expectGuestSettledIn(story, ROOM_1)
    expectNothingHalfDone(story)
  })

  /**
   * Bob waits just inside room 1, and starts to make it up as Ann takes the key
   * from the rack. She comes to the rack from the hallway. `thenAnn` says what
   * she does once the guest has the key, and `bobs` what Bob does.
   */
  const raceTheGuest = (
    story: Story,
    bobs: (me: Person) => Script,
    thenAnn: (me: Person) => Script,
  ) =>
    story.play({
      *ann(me) {
        yield* promiseARoom(me)
        yield* me.goTo(doorTo(ROOM_1))
        yield* me.waitUntil(
          "Bob is there",
          ({ players }) => roomOf(players[1].place) === ROOM_1,
        )
        yield* giveFirstKey(me, story, ROOM_1)
        yield* thenAnn(me)
      },
      *bob(me) {
        // He goes by while she talks to the guest.
        yield* me.waitUntil("Ann is asked", isAsked)
        yield* me.goThroughDoorTo(ROOM_1)
        yield* me.waitUntil(
          "Ann takes the key",
          ({ keys }) => keys[ROOM_1] !== "rack",
        )
        yield* bobs(me)
      },
    })

  it("settles in, if two make it up together before they give up", () => {
    const story = new Story(["ann", "bob"])
    raceTheGuest(
      story,
      function* (me) {
        yield* me.makeBed()
        yield* me.goAndTap(thing("pillow-1"))
        yield* me.goAndTap(itsBed)
        yield* me.goAndTap(thing("tray-1"))
        yield* me.goAndTap(aBin)
        yield* me.goAndTap(thing("towels-1"))
        yield* me.goAndTap(itsRail)
      },
      // The hallway is long, so Ann comes in after the guest, and only has
      // time for the bottle by the door.
      function* (me) {
        yield* me.goThroughDoorTo(ROOM_1)
        yield* me.goAndTap(thing("bottle-1"))
        yield* me.goAndTap(aBin)
      },
    )
    expect(isMadeUp(story.state)).toBe(true)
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
    expectGuestSettledIn(story, ROOM_1)
    expect(guestIn(story.state).moved).toBe(false)
    expectNothingHalfDone(story)
  })

  /** Gives the guest who has come back the key to room 3, and cleans up. */
  function* makeUpForIt(me: Person, story: Story): Script {
    yield* me.waitUntil("the guest is back", guestIs("complain"))
    // They can be moved even if it has been made up since they left it.
    yield* me.meetTheGuest()
    yield* answerComplaint(me, "offerOther")
    yield* me.goAndTap(hookOf(ROOM_3))
    yield* me.meetTheGuest()
    yield* me.hearOut("reassigned")
    yield* me.waitUntil("the guest has settled in", guestIs("stay"))
    yield* me.cleanAllMud()
    expectGuestSettledIn(story, ROOM_3)
  }

  it("comes back, if one of two makes it up without the other's help", () => {
    const story = new Story(["ann", "bob"])
    raceTheGuest(
      story,
      function* (me) {
        // Through two doorways, the guest takes so long that he would be done
        // in time if he started at once.
        yield* me.waitUntil("the guest is in the hallway", (state) => {
          return roomOf(guestIn(state).place) === "hallway"
        })
        yield* me.makeUpRoom()
        yield* me.goThroughDoorTo("hallway")
      },
      (me) => makeUpForIt(me, story),
    )
    expect(isMadeUp(story.state)).toBe(true)
    expectNothingHalfDone(story)
  })

  it("comes back, if a player alone starts on it after giving the key", () => {
    const story = new Story(["ann"])
    story.play({
      *ann(me) {
        yield* giveFirstKey(me, story, ROOM_1)
        yield* me.goThroughDoorTo(ROOM_1)
        yield* me.makeUpRoom()
        expect(guestIn(story.state).plan).not.toBe("stay")
        yield* me.goThroughDoorTo("hallway")
        yield* makeUpForIt(me, story)
      },
    })
    expect(isMadeUp(story.state)).toBe(true)
    expectNothingHalfDone(story)
  })
})

describe("making up room 1", () => {
  const secondsFor = (story: Story) => {
    const steps = [
      story.history.findIndex(({ players }) =>
        players.some(({ place }) => roomOf(place) === ROOM_1),
      ),
      story.history.findIndex(isMadeUp),
    ]
    expect(steps).not.toContain(-1)
    return (steps[1] - steps[0]) / CONFIG.stepsPerSecond
  }

  // Its door is at the front now, and the towels at the back.
  it("takes one player who knows where everything is well under a long wait, and two less", () => {
    const alone = new Story(["ann"])
    alone.play({
      *ann(me) {
        yield* promiseARoom(me)
        yield* me.goThroughDoorTo(ROOM_1)
        yield* me.makeUpRoom()
      },
    })
    const longWait = CONFIG.longWaitSteps / CONFIG.stepsPerSecond
    expect(secondsFor(alone)).toBeLessThan(longWait / 4)

    const together = new Story(["ann", "bob"])
    together.play({
      *ann(me) {
        yield* me.waitUntil("Bob has answered the guest", isAnswered)
        yield* me.goThroughDoorTo(ROOM_1)
        yield* me.pickUpAll()
      },
      *bob(me) {
        yield* promiseARoom(me)
        yield* me.goThroughDoorTo(ROOM_1)
        yield* me.makeBed()
      },
    })
    // The second comes through the doorway after the first, as the guest kept
    // him at the desk, so the first takes the longer work: all there is to
    // pick up, rubbish and towels too. They still share it.
    expect(secondsFor(together)).toBeLessThan(secondsFor(alone) * 0.75)
  })
})

describe("a guest who is turned away", () => {
  /** Says there is no room, and the guest walks out of the front door. */
  function* refuse(
    me: Person,
    story: Story,
    heard: "needsRoom" | "needsRoomAgain" = "needsRoom",
  ): Script {
    yield* me.meetTheGuest()
    yield* me.hear(heard)
    yield* me.answer("noRoomTonight")
    // They are still there to say goodbye.
    expect(guestIn(story.state).plan).toBe("wait")
    yield* me.hearOut("turnedAway")
    expect(guestIn(story.state).plan).toBe("leave")
    yield* me.waitUntil("the guest is gone", ({ guests }) => !guests.length)
    const [last] = story.history.findLast(({ guests }) => guests.length)!.guests
    expect(roomOf(last.place)).toBe(roomOf(innWorld.wayOut!))
  }

  const expectAsIfNeverHere = (story: Story) => {
    expect(story.state.guests).toEqual([])
    expect(story.state.keys).toEqual(ALL_HUNG)
    expectNothingHalfDone(story)
  }

  it("goes without a key or paying, after one player looks at room 1", () => {
    const story = storyOfAnother(["ann"])
    story.play({
      *ann(me) {
        // Promised nothing yet, they ask again when she is back.
        yield* me.meetTheGuest()
        yield* me.hear("needsRoom")
        yield* me.answer("rightWithYou")
        yield* me.goThroughDoorTo(ROOM_1)
        yield* me.goThroughDoorTo("hallway")
        yield* refuse(me, story, "needsRoomAgain")
        yield* me.cleanAllMud()
      },
    })
    expect(isMadeUp(story.state)).toBe(false)
    expectAsIfNeverHere(story)
  })

  it("goes while the other player has a key for them, who puts it back", () => {
    const story = storyOfAnother(["ann", "bob"])
    story.play({
      *ann(me) {
        yield* me.waitUntil(
          "Bob has a key",
          ({ keys }) => keys[ROOM_1] !== "rack",
        )
        yield* refuse(me, story)
        yield* me.cleanAllMud()
      },
      *bob(me) {
        yield* me.goAndTap(hookOf(ROOM_1))
        yield* me.goThroughDoorTo(ROOM_1)
        yield* me.waitUntil("the guest goes", ({ guests }) => !guests.length)
        expect(story.state.keys[ROOM_1]).toEqual(heldBy("bob"))
        yield* me.makeUpRoom()
        yield* me.goThroughDoorTo("hallway")
        yield* me.goAndTap(hookOf(ROOM_1))
      },
    })
    expect(isMadeUp(story.state)).toBe(true)
    expectAsIfNeverHere(story)
  })
})

describe("how the stay of the guest went", () => {
  const SECOND = CONFIG.stepsPerSecond
  function* pause(seconds: number): Script {
    for (let i = 0; i < seconds * SECOND; i += 1) yield NO_INPUT
  }
  const stayIn = ({ state }: Story) => stayOf(guestIn(state))
  const secondsWaited = ({ state }: Story) => guestIn(state).waited! / SECOND
  /**
   * The same, as one player does it who stops for so long before each thing:
   * before they pick it up, and not again before they put it away.
   */
  function* makeUpSlowly(me: Person, story: Story, seconds: number): Script {
    yield* pause(seconds)
    yield* me.makeBed()
    while (!isAllPutAway(story.state)) {
      if (carriedBy(story.state, me.id) === undefined) yield* pause(seconds)
      yield* me.putAwayNext()
    }
    yield* pause(seconds)
  }
  function* settle(me: Person, story: Story, room: string): Script {
    yield* giveFirstKey(me, story, room)
    yield* me.waitUntil("the guest has settled in", guestIs("stay"))
  }

  it.each([
    ["offerRoom5", ROOM_3, { stars: 4, reasons: [] }],
    // They would have liked the other room.
    ["letThemChoose", ROOM_3, { stars: 4, reasons: [] }],
  ] as const)("is good if the key comes at once: %s", (offer, room, stay) => {
    const story = storyOfAnother(["ann"])
    story.play({
      *ann(me) {
        // The guest has been at the desk for a while, but nobody had come yet.
        yield* me.waitUntil("half their patience is gone", (state) => {
          const guest = guestIn(state)
          return guest.unanswered > patienceOf(guest, CONFIG) / 2
        })
        yield* promiseARoom(me, offer)
        yield* settle(me, story, room)
      },
    })
    expect(stayIn(story)).toEqual(stay)
    expect(secondsWaited(story)).toBeLessThan(5)
  })

  it.each([
    ["offerMaster", { stars: 4, reasons: [] }],
    ["letThemChoose", { stars: 5, reasons: ["couldChoose"] }],
  ] as const)("is as good if room 1 is made up first: %s", (offer, stay) => {
    const story = storyOfAnother(["ann"])
    story.play({
      *ann(me) {
        yield* promiseARoom(me, offer)
        yield* me.goThroughDoorTo(ROOM_1)
        yield* me.makeUpRoom()
        yield* settle(me, story, ROOM_1)
      },
    })
    expect(stayIn(story)).toEqual(stay)
    // Well short of a long wait, even with the longer hallway and the doors to
    // open and walk through.
    const longWait = CONFIG.longWaitSteps / SECOND
    expect(secondsWaited(story)).toBeLessThan(longWait / 2)
  })

  /** Looks into both rooms and for the key, and stops to think all the time. */
  const playNewcomer = (seconds: number) => {
    const story = storyOfAnother(["ann"])
    story.play({
      *ann(me) {
        yield* promiseARoom(me, "offerMaster")
        yield* pause(2 * seconds)
        yield* me.goThroughDoorTo(ROOM_3)
        yield* pause(2 * seconds)
        yield* me.goThroughDoorTo(ROOM_1)
        yield* pause(2 * seconds)
        yield* makeUpSlowly(me, story, seconds)
        yield* me.goThroughDoorTo("lobby")
        yield* pause(seconds)
        // They have no key yet, and only hear that the guest waits for one.
        yield* me.meetTheGuest()
        yield* me.hearOut("waitsForKey")
        yield* pause(seconds)
        yield* settle(me, story, ROOM_1)
      },
    })
    return story
  }

  it("isn't spoiled by somebody new who has to find out what to do", () => {
    expect(stayIn(playNewcomer(3))).toEqual({ stars: 4, reasons: [] })
  })

  it("is worse if they dawdle", () => {
    const story = playNewcomer(6)
    expect(stayIn(story)).toEqual({ stars: 3, reasons: ["longWait"] })
  })

  it.each([
    ["offerMaster", 0, { stars: 2, reasons: ["both"] }],
    ["letThemChoose", 0, { stars: 3, reasons: ["couldChoose", "both"] }],
    ["offerMaster", 15, { stars: 1, reasons: ["both", "longWait"] }],
  ] as const)(
    "is much worse if they get the key too early: %s, then %i s of pauses",
    (offer, seconds, stay) => {
      const story = storyOfAnother(["ann", "bob"])
      story.play({
        *ann(me) {
          yield* promiseARoom(me, offer)
          yield* giveFirstKey(me, story, ROOM_1)
          yield* me.goThroughDoorTo("hallway")
        },
        *bob(me) {
          yield* me.waitUntil("the guest is back", guestIs("complain"))
          expect(stayIn(story)).toBeNull()
          yield* me.meetTheGuest()
          yield* answerComplaint(me, "getItReady")
          yield* me.goThroughDoorTo(ROOM_1)
          yield* makeUpSlowly(me, story, seconds)
          yield* me.meetTheGuest()
          yield* answerComplaint(me, "roomIsReady", "asksIfReady")
          yield* me.waitUntil("the guest has settled in", guestIs("stay"))
        },
      })
      expect(stayIn(story)).toEqual(stay)
    },
  )
})
