import { createHash } from "node:crypto"
import { expect, it } from "vitest"
import { VERSION } from "@/src/net/hello"
import type {
  InputMessage,
  JoinMessage,
  ReadyMessage,
  RoomMessage,
  StateMessage,
} from "@/src/net/messages"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/sim/input"
import { innWorld } from "@/src/sim/rooms"
import { doorTo, hookOf, someLitter, Story, theBed } from "../sim/play"

/** A game in which a bit of everything happens. */
const playAll = () => {
  const story = new Story(["ann", "bob"])
  story.play({
    *ann(me) {
      yield* me.meetTheGuest()
      yield* me.hear("needsRoom")
      yield* me.answer("cleanFirst")
      yield* me.hearOut("coldAndTired")
      yield* me.goAndTap(hookOf("room-1"))
      yield* me.meetTheGuest()
      yield* me.hearOut("assigned")
      yield* me.waitUntil("they complain", ({ guests }) =>
        guests.some(({ plan }) => plan === "complain"),
      )
      yield* me.meetTheGuest()
      yield* me.hear("complaint")
      yield* me.answer("getItReady")
      yield* me.hearOut("willWaitUntilReady")
      yield* me.cleanAllMud()
    },
    *bob(me) {
      yield* me.goThroughDoorTo("room-1")
      yield* me.goAndTap(someLitter)
      yield* me.goTo(theBed)
      yield* me.holdUntil("a bit is done", ({ fixtures }) => {
        return fixtures["bed-1"].work > 20
      })
      yield* me.goTo(doorTo("hallway"))
      for (const away of ["briefly", "forGood"] as const)
        yield { ...NO_INPUT, away }
    },
  })
  return story.history
}

/** What of a room can differ between two windows that play together. */
const LOOKS = ["windows", "lamps", "floors", "scenery"]

it("has a new version whenever the game isn't the same any more", () => {
  const messages = playAll().map((state): StateMessage => ({
    ...{ kind: "state", state, used: { input: 1, ahead: 0 } },
  }))
  const input: InputMessage = { kind: "input", number: 1, input: NO_INPUT }
  const lobby: [JoinMessage, RoomMessage, ReadyMessage] = [
    { kind: "join", token: "A", name: "Ann" },
    {
      kind: "room",
      name: "Bob",
      isReady: false,
      areYouReady: false,
      game: "G",
      at: { step: 0, playFrom: null },
    },
    { kind: "ready", isReady: true },
  ]
  const all = JSON.stringify(
    [CONFIG, innWorld, input, messages, lobby],
    (key, value: unknown) => (LOOKS.includes(key) ? undefined : value),
  )
  const game = createHash("sha256").update(all).digest("hex").slice(0, 12)
  expect(
    { version: VERSION, game },
    "Two windows with and without this change can't play together. Raise " +
      "VERSION in src/net/hello.ts, and put both here",
  ).toEqual({ version: 87, game: "8a23ac20608d" })
})
