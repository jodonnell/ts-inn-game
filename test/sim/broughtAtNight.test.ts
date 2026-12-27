import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG, type Config } from "@/src/sim/config"
import { DIALOGUE } from "@/src/sim/dialogue"
import { NO_INPUT } from "@/src/shared/sim/input"
import { innWorld as world } from "@/src/sim/rooms"
import { wokenBy } from "@/src/sim/singing"
import type { GameState, Guest } from "@/src/sim/state"
import { happinessOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { Person, type Script, type Target } from "./play"
import { fridayNight, HOUR, minutesOf, UP_ALL_NIGHT } from "./saturday"
import { awakeSince } from "./tired"
import { guestOf, withGuest } from "./states"
import { towelsOf } from "./towelsOf"

/*
 * Who has asked for something and fallen asleep over it, as it is brought to them: played
 * from the hallway to their room and out again.
 */

const ROOM = "room-3"
const { hallwayEntrance, bathroom } = world.guestRooms[ROOM]
/** Every door that is used wakes who sleeps behind it. */
const LOUD: Config = { ...UP_ALL_NIGHT, noise: { ...CONFIG.noise, door: 100 } }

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
/** Every state while somebody does this. */
const play = (
  start: GameState,
  does: (somebody: Person) => Script,
  id = "ann",
  config = LOUD,
) => {
  const seen = { state: start, seconds: 0 }
  const script = does(new Person(seen, id, world))
  const states = [start]
  for (let next = script.next(); !next.done; next = script.next()) {
    seen.state = tick(world, seen.state, { [id]: next.value }, config)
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

describe("a guest who got what they asked for a while ago", () => {
  const { start, does } = BROUGHT.toilet
  const GRATEFUL = stepsIn(CONFIG.gratefulMinutes, CONFIG)
  const BOB = world.guestRooms["room-5"].hallwayEntrance
  const wait = (state: GameState, steps: number) => {
    let now = state
    for (let i = 0; i < steps; i += 1) now = tick(world, now, {}, LOUD)
    return now
  }
  /** Up all the while, as they had only just gone to bed. */
  const awake = {
    ...withGuest(start, ASKED, {
      ...awakeSince(minutesOf(start) - 1),
      ...{ doing: "reading", busyUntil: minutesOf(start) + 5 * HOUR },
    }),
    players: [
      { id: "ann", place: hallwayEntrance },
      { id: "bob", place: BOB },
    ],
  }
  const { abed: _, ...up } = guestOf(awake, ASKED)
  void _
  const reads: GameState = {
    ...awake,
    guests: awake.guests.map((each) => (each.id === ASKED ? up : each)),
  }
  const inAndOut = function* (somebody: Person): Script {
    yield* somebody.goThroughDoorTo(ROOM)
    yield* somebody.goThroughDoorTo("hallway")
  }
  const shoutsIn = (states: readonly GameState[]) =>
    states.flatMap((state) => {
      const { says } = guestOf(state, ASKED)
      return says && DIALOGUE[says.line].isShouted ? [says.line] : []
    })

  describe.each([
    ["asleep", start],
    ["awake", reads],
  ])("and is %s", (_, asks) => {
    const done = play(asks, function* (ann) {
      yield* does(ann)
      yield* ann.goThroughDoorTo("hallway")
    }).at(-1)!

    it("minds nobody who comes back at once, nor somebody else", () => {
      const both = { ...done, players: reads.players }
      for (const id of ["ann", "bob"]) {
        const states = play(both, inAndOut, id)
        expect(shoutsIn(states)).toEqual([])
        expect(guestOf(states.at(-1)!, ASKED).disturbed).toBeUndefined()
        expect(guestOf(states.at(-1)!, ASKED).woken).toBeUndefined()
      }
    })

    it("shouts as ever at who comes in long after", () => {
      const states = play(wait(done, 2 * GRATEFUL), inAndOut)
      expect(shoutsIn(states).length).toBeGreaterThan(0)
      const { disturbed, woken } = guestOf(states.at(-1)!, ASKED)
      expect(disturbed ?? woken).toBeTruthy()
    })
  })

  it("minds nobody who has stayed for long, as they go", () => {
    const stays = play(start, function* (ann) {
      yield* does(ann)
      for (let i = 0; i < 2 * GRATEFUL; i += 1) yield NO_INPUT
      yield* ann.goThroughDoorTo("hallway")
    })
    expect(shoutsIn(stays)).toEqual([])
    expect(guestOf(stays.at(-1)!, ASKED).woken).toBeUndefined()
  })
})

it("isn't as it says of a guest that they got something in a step to come", () => {
  const { start } = BROUGHT.towel
  const { step } = start
  expect(
    stateOf(withGuest(start, ASKED, { expects: step }), world),
  ).toBeTruthy()
  const later = withGuest(start, ASKED, { expects: step + 1 })
  expect(stateOf(later, world)).toBeNull()
})

describe("a guest who sleeps and has asked for something", () => {
  it("isn't angry at who is there with it as somebody's song wakes them", () => {
    const { start } = BROUGHT.towel
    const { says, woken } = wokenBy(
      ...(["heardSinging", guestOf(tick(world, start, {}), ASKED)] as const),
      ...([true, start.step] as const),
    )
    expect(DIALOGUE[says!.line].isShouted).toBeUndefined()
    expect(woken).toBeUndefined()
  })

  it("shouts as ever at who runs about in their room", () => {
    const quiet = { ...LOUD, noise: { door: 0, runStep: 100 } }
    const states = play(
      BROUGHT.towel.start,
      function* (ann) {
        yield* ann.goThroughDoorTo(ROOM)
        for (let i = 0; i < CONFIG.stepsPerSecond; i += 1)
          yield { ...NO_INPUT, moveX: i % 10 < 5 ? 1 : -1, runs: true }
      },
      "ann",
      quiet,
    )
    expect(guestOf(states.at(-1)!, ASKED).woken).toBe(1)
  })
})
