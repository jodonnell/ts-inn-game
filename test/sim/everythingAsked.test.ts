import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { webOverBed } from "@/src/sim/cobwebs"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG, type Config } from "@/src/sim/config"
import { BED_SHOUTS } from "@/src/sim/brokenBed"
import { DIALOGUE, type LineId } from "@/src/sim/dialogue"
import { bedOf } from "@/src/sim/beds"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest, Want } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { bedNight } from "./bedNight"
import { Person } from "./play"
import { FREE, fridayNight, HOUR, minutesOf, QUIET_DAYS } from "./saturday"
import { awakeSince, onlyResting, outOfBed } from "./tired"
import { guestOf, withGuest } from "./states"

/*
 * All that guests ask for, one after the other: nobody who comes to their room for it is
 * shouted at, before it is done and for a while after, whichever player it is, whether they
 * sleep or not. Nor is anybody by who shares the room with them.
 */

const ROOM = "room-3"
/** Every door that is used wakes who sleeps behind it. */
const LOUD: Config = {
  ...QUIET_DAYS,
  noise: { ...CONFIG.noise, door: 100 },
}
const night = fridayNight(world, { players: ["ann", "bob"] })
const inRoom = (state: GameState, room: string) =>
  state.guests.filter((guest) => guest.room === room)
const { id: ASKED } = inRoom(night, ROOM)[0]
/** Who came last, and could still say that something is wrong with their room. */
const { id: NEW } = inRoom(night, FREE)[0]
const { step } = night
const NOW = Math.floor(minutesOf(night))
const OTHER = "other"

type Mood = "asleep" | "awake"
/** Everybody asleep, or up and reading, and two of them in the room of who asks. */
const inn = (mood: Mood): GameState => {
  const as = (guest: Guest): Guest =>
    mood === "asleep"
      ? guest
      : {
          ...{ ...onlyResting(outOfBed(guest)), doing: "reading" },
          ...{ ...awakeSince(NOW - 1), busyUntil: NOW + 9 * HOUR },
        }
  const { x, width } = bedOf(world, ROOM)!
  const asks = as(guestOf(night, ASKED))
  const place = { ...asks.place, x: 2 * x + width - asks.place.x }
  return {
    ...night,
    guests: [...night.guests.map(as), { ...asks, id: OTHER, place }],
  }
}

type Asked = Readonly<{
  /** The state in which they have just asked for it. */
  asks: (state: GameState) => GameState
  /** The state as it is done. */
  done: (state: GameState) => GameState
  /** Who asks, if it isn't the usual one. */
  by?: (state: GameState) => string
  /** It can only be asked for by who is up. */
  onlyAwake?: true
  /** They aren't in their room until it is done. */
  isAway?: true
}>

const without = (state: GameState, ...fields: readonly (keyof Guest)[]) => ({
  ...state,
  guests: state.guests.map((guest) =>
    guest.id === ASKED
      ? (Object.fromEntries(
          Object.entries(guest).filter(
            ([field]) => !fields.some((each) => each === field),
          ),
        ) as Guest)
      : guest,
  ),
})
const untilItIs = (
  start: GameState,
  isSo: (state: GameState) => boolean,
): GameState => {
  let state = start
  for (let i = 0; !isSo(state); i += 1) {
    if (i > stepsIn(3 * HOUR, CONFIG)) throw new Error("It never came to that")
    state = tick(world, state, {}, LOUD)
  }
  return state
}
const wanting = (
  what: Want,
  change: (state: GameState) => Partial<GameState> = () => ({}),
): Asked => ({
  asks: (state) => {
    const wants = { what, since: step } as const
    const asked = withGuest(state, ASKED, { wants, calledAt: 0 })
    return { ...asked, ...change(asked) }
  },
  done: (state) => without(state, "wants"),
})
const withWeb = ({ webs }: GameState) => {
  const { [webOverBed(world, ROOM)!.id]: _, ...others } = webs
  void _
  return { webs: others }
}
const LATER = {
  cameOn: CONFIG.luggage.fromDay,
  checksOut: CONFIG.luggage.fromDay + 2,
}
/** Only who drinks coffee asks for one. */
const { craving: CRAVING } = night.guests.find(({ craving }) => craving)!
const TRAY = "breakfast-tray-1"
const settledIn = (state: GameState, id: string) =>
  untilItIs(state, (each) => guestOf(each, id).plan === "stay")

const ALL: Readonly<
  Record<
    | Want
    | ("luggageUp" | "luggageDown" | "breakfast" | "ring" | "brokenBed")
    | ("anotherRoom" | "roomMadeUp"),
    Asked
  >
> = {
  towel: wanting("towel"),
  toilet: wanting("toilet"),
  coffee: wanting("coffee", ({ guests }) => ({
    guests: guests.map((guest) =>
      guest.id === ASKED ? { ...guest, craving: CRAVING } : guest,
    ),
  })),
  bin: wanting("bin", ({ bins }) => ({ bins: { ...bins, [ROOM]: 1 } })),
  cobweb: wanting("cobweb", withWeb),
  sheets: wanting("sheets"),
  luggageUp: {
    asks: (state) => withGuest(state, ASKED, { awaitsLuggage: step, ...LATER }),
    done: (state) => without(state, "awaitsLuggage"),
  },
  luggageDown: {
    asks: (state) =>
      withGuest(state, ASKED, {
        ...{ asksDown: step, checkOutAt: NOW + 5 * HOUR },
        checksOut: 1,
      }),
    done: (state) => state,
    onlyAwake: true,
  },
  breakfast: {
    asks: (state) => ({
      ...withGuest(state, ASKED, {
        breakfast: { what: "toast", by: NOW + 7 * HOUR },
      }),
      ...{ innOwns: ["kitchen"], kitchen: { opensOn: 0 } },
      trays: {
        [TRAY]: { kind: "carried", by: "ann", since: step, toast: "good" },
      },
    }),
    done: (state) => ({ ...without(state, "breakfast"), trays: {} }),
  },
  ring: {
    asks: (state) => ({ ...state, ring: { by: ASKED, since: step, work: 0 } }),
    done: (state) => ({ ...state, ring: null }),
  },
  brokenBed: {
    asks: () =>
      untilItIs(
        bedNight(world, { seed: 1, players: ["ann", "bob"] }),
        ({ brokenBed }) => brokenBed !== null,
      ),
    done: (state) => ({
      ...withGuest(state, state.brokenBed!.guest, {
        newBed: { at: state.step, came: "soon" },
      }),
      brokenBed: null,
    }),
    by: ({ brokenBed }) => brokenBed!.guest,
    onlyAwake: true,
  },
  anotherRoom: {
    asks: (state) => {
      const { doing: _, ...guest } = guestOf(state, NEW)
      void _
      const theirs = { ...guest, plan: "inspect", wrong: "both" } as const
      const guests = state.guests.map((each) =>
        each.id === NEW ? theirs : each,
      )
      return { ...state, guests }
    },
    done: (state) => settledIn(state, NEW),
    by: () => NEW,
    onlyAwake: true,
    isAway: true,
  },
  roomMadeUp: {
    asks: (state) => {
      const { doing: _, ...guest } = guestOf(state, ASKED)
      void _
      const place = world.guestRooms[ROOM].hallwayEntrance
      const bed = bedOf(world, ROOM)!.id
      return {
        ...state,
        guests: state.guests.flatMap((each): readonly Guest[] => {
          if (each.id === OTHER) return []
          return each.id === ASKED
            ? [{ ...guest, plan: "comeBack", place }]
            : [each]
        }),
        fixtures: { ...state.fixtures, [bed]: { done: false, work: 0 } },
      }
    },
    done: (state) => settledIn(state, ASKED),
    onlyAwake: true,
    isAway: true,
  },
}

/** Whose bed breaks shouts at that, and not at who comes. */
const isShoutedAtSomebody = (line: LineId) =>
  DIALOGUE[line].isShouted === true && !BED_SHOUTS.some((each) => each === line)

/** Every state while somebody goes in there from the hallway, and out again. */
const inAndOut = (start: GameState, id: string, room: string) => {
  const { hallwayEntrance } = world.guestRooms[room]
  const seen: { state: GameState; seconds: number } = {
    state: {
      ...start,
      players: start.players.map((each) =>
        each.id === id ? { ...each, place: hallwayEntrance } : each,
      ),
    },
    seconds: 0,
  }
  const somebody = new Person(seen, id, world)
  const script = (function* () {
    yield* somebody.goThroughDoorTo(room)
    yield* somebody.goThroughDoorTo("hallway")
  })()
  const states: GameState[] = []
  for (let next = script.next(); !next.done; next = script.next()) {
    seen.state = tick(world, seen.state, { [id]: next.value }, LOUD)
    states.push(seen.state)
  }
  return states
}

const CASES = Object.entries(ALL).flatMap(([what, asked]) =>
  (["asleep", "awake"] as const)
    .filter((mood) => mood === "awake" || !asked.onlyAwake)
    .map((mood) => [what, mood, asked] as const),
)

describe.each(CASES)("a guest who has asked for %s, %s", (_, mood, asked) => {
  const start = asked.asks(inn(mood))
  const id = asked.by?.(start) ?? ASKED
  const { room } = guestOf(start, id)

  it("minds neither player who comes for it, nor back soon after, and nobody else of the room does", () => {
    expect(stateOf(start, world) !== null).toBe(true)
    let state = tick(world, start, {}, LOUD)
    const comeAndGo = () => {
      for (const player of ["ann", "bob"]) {
        const states = inAndOut(state, player, room!)
        state = states.at(-1)!
        const shouted = states.flatMap(({ guests }) =>
          guests.flatMap(({ says, ...guest }) =>
            guest.room === room && says && isShoutedAtSomebody(says.line)
              ? [says.line]
              : [],
          ),
        )
        expect([...new Set(shouted)]).toEqual([])
        for (const guest of inRoom(state, room!)) {
          expect(guest.woken).toBeUndefined()
          expect(guest.disturbed).toBeUndefined()
        }
      }
    }
    if (!asked.isAway) comeAndGo()
    state = tick(world, asked.done(state), {}, LOUD)
    comeAndGo()
    expect(stateOf(state, world) !== null).toBe(true)
  })
})

it("is about something: who has asked for nothing shouts", () => {
  for (const mood of ["asleep", "awake"] as const) {
    const end = inAndOut(inn(mood), "ann", ROOM).at(-1)!
    for (const { woken, disturbed } of inRoom(end, ROOM))
      expect(woken ?? disturbed).toBeTruthy()
  }
})
