import { NO_INPUT } from "@/src/sim/input"
import type { GameState } from "@/src/sim/state"
import type { World } from "@/src/sim/world"
import {
  doorTo,
  hookOf,
  someLitter,
  Story,
  theBed,
  type Person,
  type Script,
} from "../sim/play"

/* Stories in which a bit of everything happens, to save in the middle of. */

/** Whether a state is one to save at. */
export type Moment = (state: GameState) => boolean

export const planIs =
  (plan: string): Moment =>
  ({ guests }) =>
    guests.some((guest) => guest.plan === plan)
export const hears =
  (line: string): Moment =>
  ({ players }) =>
    players.some(({ talk }) => talk?.line === line)

/**
 * Gives the guest room 1. One who was promised a room already only says that
 * they wait for the key.
 */
function* giveRoom1(me: Person, isPromised = false): Script {
  yield* me.meetTheGuest()
  if (isPromised) {
    yield* me.hearOut("waitsForKey")
  } else {
    yield* me.hear("needsRoom")
    yield* me.answer("offerRoom5")
    yield* me.hearOut("willWait")
  }
  yield* me.goAndTap(hookOf("room-1"))
  yield* me.meetTheGuest()
  yield* me.hearOut("assigned")
}

/** The guest comes back from room 1, and gets room 3. */
function* moveToRoom3(me: Person): Script {
  yield* me.waitUntil("the guest is back", planIs("complain"))
  yield* me.meetTheGuest()
  yield* me.hear("complaint")
  yield* me.answer("offerOther")
  yield* me.hearOut("willWait")
  yield* me.goAndTap(hookOf("room-3"))
  yield* me.meetTheGuest()
  yield* me.hearOut("reassigned")
  yield* me.waitUntil("the guest has settled in", planIs("stay"))
  yield* me.cleanAllMud()
}

/** Their report comes, and they read and close it. */
const closeReport = (me: Person) =>
  me.waitUntil("the report is closed", ({ report, players }) => {
    const isOpen = players.some(({ reads }) => reads !== undefined)
    return typeof report !== "number" && !isOpen
  })

export const playAlone = (world?: World) => {
  const alone = new Story(["ann"], world)
  alone.play({
    *ann(me) {
      yield* giveRoom1(me)
      yield* moveToRoom3(me)
      yield* me.goThroughDoorTo("room-1")
      yield* me.makeUpRoom()
      yield* closeReport(me)
    },
  })
  return alone
}

/** Two players, who are in different rooms for much of it. */
export const playTogether = (world?: World) => {
  const together = new Story(["ann", "bob"], world)
  together.play({
    *ann(me) {
      yield* me.waitUntil("Bob is at the bed", ({ fixtures }) => {
        return fixtures["bed-1"].work > 0
      })
      // Bob promised them a room as he passed.
      yield* giveRoom1(me, true)
      yield* me.waitUntil("the guest is back", planIs("complain"))
      yield* me.waitUntil("the key is back", ({ keys }) => {
        return keys["room-3"] === "rack"
      })
      yield* moveToRoom3(me)
      yield* closeReport(me)
    },
    *bob(me) {
      // The guest asks him first, as he passes on his way.
      yield* me.meetTheGuest()
      yield* me.hear("needsRoom")
      yield* me.answer("offerRoom5")
      yield* me.hearOut("willWait")
      yield* me.goThroughDoorTo("room-1")
      yield* me.goTo(theBed)
      yield* me.holdUntil("Ann is done talking", hears("waitsForKey"))
      yield* me.goAndTap(someLitter)
      yield* me.goTo(doorTo("hallway"))
      yield* me.goAndTap(hookOf("room-3"))
      // Away from the rack, as the pillow he drops there would be in the way
      yield* me.goTo(doorTo("hallway"))
      for (let i = 0; i < 100; i += 1) yield { ...NO_INPUT, away: "briefly" }
      yield { ...NO_INPUT, away: "forGood" }
      // Not before, or the guest would complain to him as he cleans by the desk
      yield* me.waitUntil("the guest has settled in", planIs("stay"))
      yield* me.cleanAllMud()
    },
  })
  return together
}
