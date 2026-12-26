import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG, type Config } from "@/src/sim/config"
import { DIALOGUE } from "@/src/sim/dialogue"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { happinessOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { Person, type Script, type Target } from "./play"
import { fridayNight } from "./saturday"
import { guestOf, withGuest } from "./states"
import { towelsOf } from "./towelsOf"

/*
 * Who has asked for something and fallen asleep over it, as it is brought to them: played
 * from the hallway to their room and out again.
 */

const ROOM = "room-3"
const { hallwayEntrance, bathroom } = world.guestRooms[ROOM]
/** Every door that is used wakes who sleeps behind it. */
const LOUD: Config = { ...CONFIG, noise: { ...CONFIG.noise, door: 100 } }

const night = fridayNight(world)
const { id: ASKED } = night.guests.find(({ room }) => room === ROOM)!
const HOLDALL = `holdall-1-${ASKED}`

/** They have asked for something, and Ann stands before their door. */
const asleepOver = (
  change: Partial<Guest>,
  others: Partial<GameState> = {},
): GameState => ({
  ...withGuest(night, ASKED, change),
  players: [{ id: "ann", place: hallwayEntrance }],
  ...others,
})
const target = (room: string, ...kinds: readonly string[]): Target => ({
  name: kinds.join(" or "),
  isIt: ({ tap, hold }) =>
    [tap?.kind, hold?.type].some((each) => each && kinds.includes(each)),
  maps: () => [room],
})
/** Every state while Ann does this. */
const play = (start: GameState, does: (ann: Person) => Script) => {
  const seen = { state: start, seconds: 0 }
  const script = does(new Person(seen, "ann", world))
  const states = [start]
  for (let next = script.next(); !next.done; next = script.next()) {
    seen.state = tick(world, seen.state, { ann: next.value }, LOUD)
    seen.seconds += 1 / CONFIG.stepsPerSecond
    states.push(seen.state)
  }
  return states
}
const isAwake = (state: GameState) => guestOf(state, ASKED).doing !== "sleeping"

/** What they have asked for, what Ann has in hand for it, and what she does in there. */
const BROUGHT = {
  towel: {
    start: asleepOver(
      { wants: { what: "towel", since: night.step }, calledAt: 0 },
      { towels: towelsOf("ann") },
    ),
    *does(ann: Person): Script {
      yield* ann.goAndTap(target(ROOM, "giveTowel", "leaveTowel"))
    },
    isDone: (state: GameState) => !guestOf(state, ASKED).wants,
  },
  luggage: {
    start: asleepOver(
      {
        awaitsLuggage: night.step,
        ...{
          cameOn: CONFIG.luggage.fromDay,
          checksOut: CONFIG.luggage.fromDay + 2,
        },
      },
      { luggage: { [HOLDALL]: { kind: "carried", by: "ann" } } },
    ),
    *does(ann: Person): Script {
      yield* ann.goThroughDoorTo(ROOM)
      yield* ann.goAndTap(target(ROOM, "putDown"))
    },
    isDone: (state: GameState) =>
      guestOf(state, ASKED).awaitsLuggage === undefined,
  },
  toilet: {
    start: asleepOver({
      ...{ wants: { what: "toilet", since: night.step }, calledAt: 0 },
    }),
    *does(ann: Person): Script {
      yield* ann.goTo(target(bathroom!, "toilet"))
      yield* ann.holdUntil("it works", (state) => !guestOf(state, ASKED).wants)
    },
    isDone: (state: GameState) => !guestOf(state, ASKED).wants,
  },
}

describe.each(Object.entries(BROUGHT))(
  "a guest who fell asleep over the %s they asked for",
  (_, { start, does, isDone }) => {
    const states = play(start, function* (ann) {
      yield* does(ann)
      yield* ann.goThroughDoorTo("hallway")
    })
    const end = states.at(-1)!
    const said = new Set(
      states.flatMap((state) => guestOf(state, ASKED).says?.line ?? []),
    )

    it("wakes from the door, and shouts at nobody", () => {
      expect(isDone(end)).toBe(true)
      expect(states.some(isAwake)).toBe(true)
      expect([...said].filter((line) => DIALOGUE[line].isShouted)).toEqual([])
      expect(said.size).toBeGreaterThan(0)
    })

    it("minds nothing of it", () => {
      expect(guestOf(end, ASKED).woken).toBeUndefined()
      expect(guestOf(end, ASKED).disturbed).toBeUndefined()
      expect(happinessOf(guestOf(end, ASKED))).toBeGreaterThanOrEqual(
        happinessOf(guestOf(start, ASKED)),
      )
    })

    it("sleeps again soon after, in a state that others take", () => {
      for (const state of states) expect(stateOf(state, world)).toBe(state)
      let state = end
      const soon = stepsIn(2 * CONFIG.backToSleepMinutes, CONFIG)
      for (let i = 0; i < soon; i += 1) state = tick(world, state, {}, LOUD)
      expect(isAwake(state)).toBe(false)
    })
  },
)
