import { describe, expect, it } from "vitest"
import { CONFIG, type Config } from "@/src/sim/config"
import { stepsIn } from "@/src/sim/clock"
import { laterDay } from "@/src/sim/laterDay"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { EAGER, morning } from "./downstairs"
import { withHelenIn } from "./helenSits"
import { beforeEarly, theEarly } from "./earlyMorning"
import { minutesOf } from "./saturday"

/*
 * Whoever sends somebody to a seat in the lobby minds everybody who has one: also those of
 * a story, who are no guests, the friends of a surprise party, and the guests of a wedding.
 */

/** The seats that somebody has got for this since `before`. */
type Seats = (state: GameState) => readonly (string | undefined)[]

const seatsOf =
  (idsOf: (state: GameState) => readonly (string | undefined)[]): Seats =>
  (state) =>
    idsOf(state).map((id) => state.guests.find((each) => each.id === id)?.seat)
const got = (seats: Seats, state: GameState) =>
  seats(state).flatMap((seat) => seat ?? [])

/** The last state before somebody got a seat for it, and the first one after. */
const untilSeated = (
  start: GameState,
  seats: Seats,
  minutes = 180,
  config: Config = CONFIG,
) => {
  let before = start
  for (let i = 0; i < stepsIn(minutes, CONFIG); i += 1) {
    const after = tick(world, before, {}, config)
    if (got(seats, after).length > got(seats, before).length)
      return { before, after }
    before = after
  }
  throw new Error("Nobody got a seat")
}

const begun = (event: string) =>
  laterDay(world, { seed: 1, players: ["ann"], event })

const EVENTS: Readonly<Record<string, readonly [() => GameState, Seats]>> = {
  "who doesn't speak to another": [
    () => begun("not-speaking"),
    seatsOf(({ feud }) => feud?.pair ?? []),
  ],
  "in a séance": [
    () => begun("seance"),
    ({ seance }) => seance?.circle.map(({ seat }) => seat) ?? [],
  ],
  "whose friends surprise them": [
    () => begun("surprise-party"),
    seatsOf((state) => [state.party?.guest]),
  ],
  "who came in far too early": [
    beforeEarly,
    (state) =>
      state.guests.some(({ early }) => early) ? [theEarly(state).seat] : [],
  ],
}

describe("a guest who goes to a seat in the lobby", () => {
  it.each(Object.entries(EVENTS))(
    "%s leaves that of somebody of a story to them",
    (_, [start, seats]) => {
      const { before, after } = untilSeated(start(), seats)
      // Somebody may sit there already, and stay where they are.
      const had = before.guests.flatMap(({ seat }) => seat ?? [])
      const [seat] = got(seats, after).filter((each) => !had.includes(each))
      const taken = untilSeated(withHelenIn(before, seat), seats, 1).after
      expect(got(seats, taken)).not.toContain(seat)
    },
  )

  it("leaves those of a wedding, and where friends hide for a surprise", () => {
    // Anybody who sits down for a while: see sitting.ts.
    const seats = seatsOf(({ guests }) => guests.map(({ id }) => id))
    const { before, after } = untilSeated(morning(), seats, 180, EAGER)
    const [seat] = got(seats, after)
    const { step } = before
    // So long before it, those who only sit down may still have the others.
    const hour = minutesOf(before) + 2 * CONFIG.wedding.keepsFree
    const wedding = { booked: step, hour, seats: [{ seat, since: step }] }
    const friend = { id: "friend-1", look: 1, place: world.desk, spot: seat }
    // Whose party it is stays in for it, and so is somebody else.
    const party = { guest: "somebody", since: step, friends: [friend] }
    for (const change of [{ wedding }, { party }]) {
      const taken = untilSeated(
        ...([{ ...before, ...change }, seats, 1, EAGER] as const),
      ).after
      expect(got(seats, taken)).not.toContain(seat)
    }
  })
})
