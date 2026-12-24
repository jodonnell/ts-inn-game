import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { minutesAt, playStepAt, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { openDisasters } from "@/src/sim/disasters"
import { frenzyOf } from "@/src/sim/frenzy"
import { isPowerOut } from "@/src/sim/power"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { frontDoorOf } from "@/src/sim/visitor"
import { quietInn as innWorld } from "../quietInn"
import { gameWith, IN_HALLWAY, IN_MANAGER_ROOM } from "../ui/inn"
import { NOBODY_COMES } from "./saturday"

/*
 * How the disasters of the first day wait for each other. What each does by itself is
 * tested with it: see firstDay.test.ts, arrivals.test.ts and panic.test.ts.
 */

const { arrivals, firstDay, startMinute } = CONFIG
const minutesOf = (state: GameState) => minutesAt(playStepAt(state), CONFIG)
const stepAt = (minute: number) => stepsIn(minute - startMinute, CONFIG)

/** A mouse that stays where it is, far from Ann */
const MOUSY: Partial<GameState> = {
  mice: { "room-3": { place: IN_HALLWAY, random: 1, sits: 100_000 } },
}
const OVER = { blows: 1, over: 2 }
/** The wind blows in, and nobody has shut the door */
const WINDY: Partial<GameState> = {
  wind: { blows: 1 },
  doors: { ...gameWith({}).doors, [frontDoorOf(innWorld)!.id]: true },
}
const HONKING: Partial<GameState> = {
  goose: { place: IN_HALLWAY, does: "honks", since: 1 },
}
/** A toilet has run over, and its guest shouts of it: see pileUp.ts. */
const FLOODED: Partial<GameState> = {
  pileUp: 1,
  guests: [
    {
      ...{ ...gameWith({}).guests[0], plan: "stay", room: "room-3" },
      wants: { what: "toilet", since: 2 },
    },
  ],
}
const DARK: Partial<GameState> = { power: { out: 1, work: 0 } }
/** Ann on her own at a time of day, with only this going wrong. */
const dayAt = (minute: number, wrong: Partial<GameState> = {}) =>
  gameWith(
    { ann: { place: IN_MANAGER_ROOM } },
    {
      ...{ step: stepAt(minute), guests: [], mice: { "room-3": "gone" } },
      ...{ wind: OVER, ...wrong },
    },
  )
/** The same with the crowd held back until just after then, as it has been all day */
const heldAt = (minute: number, wrong: Partial<GameState> = {}) => {
  const due = arrivals.onDays.flatMap((count) =>
    Array.from({ length: count }, (_, i) => minute + 1 + i * arrivals.apart),
  )
  return dayAt(minute, { ...wrong, arrivals: { came: 0, due } })
}
/** The states from one until something is so, but no later than at a time of day. */
const until = (
  start: GameState,
  latest: number,
  isSo: (state: GameState) => boolean = () => false,
) => {
  const states = [start]
  while (!isSo(states.at(-1)!) && minutesOf(states.at(-1)!) < latest)
    states.push(tick(innWorld, states.at(-1)!, {}))
  return states
}
const last = (states: readonly GameState[]) => states.at(-1)!
const hasCome = ({ arrivals: { came } }: GameState) => came > 0
const haveAllCome = ({ arrivals: { due } }: GameState) => due.length === 0

describe("what is going wrong", () => {
  it("is each thing until it has been seen to", () => {
    expect(openDisasters(dayAt(arrivals.comes.from))).toEqual([])
    const all = { ...WINDY, ...DARK, ...MOUSY, ...HONKING, ...FLOODED }
    expect(openDisasters(dayAt(arrivals.comes.from, all))).toEqual(
      expect.arrayContaining(["mouse", "wind", "powerCut", "goose", "flood"]),
    )
  })

  it("is a crowd until each is promised a room, or has left", () => {
    const start = dayAt(arrivals.comes.from)
    const states = until(start, firstDay.crowdBy, haveAllCome)
    expect(openDisasters(last(states))).toEqual(["crowd"])
    expect(openDisasters({ ...last(states), guests: [] })).toEqual([])
    // Who has been promised one waits for it for as long as it takes.
    const [first, ...others] = last(states).guests
    const promised = { ...first, answer: "given" } as const
    expect(
      openDisasters({ ...last(states), guests: [promised, ...others] }),
    ).toEqual(["crowd"])
    expect(openDisasters({ ...last(states), guests: [promised] })).toEqual([])
  })
})

describe("the crowd", () => {
  const { comes } = arrivals
  const before = comes.from - 1

  it("waits outside until the door is shut on the wind, and then comes at once", () => {
    const held = last(until(dayAt(before, WINDY), comes.to + 10))
    expect(hasCome(held)).toBe(false)
    expect(stateOf(held, innWorld)).toBe(held)
    const shut = until({ ...held, wind: OVER }, comes.to + 20, haveAllCome)
    const comings = shut.filter(
      ({ arrivals: { came } }, i) => i > 0 && came > shut[i - 1].arrivals.came,
    )
    // One behind the other, as ever
    expect(comings).toHaveLength(arrivals.onDays[0])
  })

  it("doesn't wait for ever", () => {
    const start = heldAt(firstDay.crowdBy - 5, WINDY)
    expect(hasCome(last(until(start, firstDay.crowdBy - 1)))).toBe(false)
    expect(hasCome(last(until(start, firstDay.crowdBy + 2)))).toBe(true)
  })

  it("isn't the third thing at once, until everything may be", () => {
    const two = { ...MOUSY, ...DARK }
    const long = last(
      until(heldAt(firstDay.crowdBy - 1, two), firstDay.crowdBy + 9),
    )
    expect(hasCome(long)).toBe(false)
    const mended = { ...long, power: { back: 1 } }
    expect(hasCome(last(until(mended, firstDay.crowdBy + 12)))).toBe(true)
    const start = heldAt(firstDay.pileUp - 2, two)
    expect(hasCome(last(until(start, firstDay.pileUp + 2)))).toBe(true)
  })
})

describe("the power cut", () => {
  const { powerOut, powerBy, pileUp } = firstDay
  const quiet = { ...NOBODY_COMES }

  it("waits for the mouse to be chased out, and then comes at once", () => {
    const start = dayAt(powerOut - 1, { ...quiet, ...MOUSY })
    const held = last(until(start, powerOut + 5))
    expect(isPowerOut(held)).toBe(false)
    expect(
      isPowerOut(tick(innWorld, { ...held, mice: { "room-3": "gone" } }, {})),
    ).toBe(true)
  })

  it("doesn't wait for ever", () => {
    const start = dayAt(powerBy - 2, { ...quiet, ...MOUSY })
    const states = until(start, powerBy + 2, isPowerOut)
    expect(isPowerOut(last(states))).toBe(true)
    expect(minutesOf(last(states))).toBeGreaterThan(powerBy - 1)
  })

  it("comes after the crowd, and once they are seen to", () => {
    const start = dayAt(powerOut - 1)
    const crowded = last(until(start, powerOut + 5))
    expect(isPowerOut(crowded)).toBe(false)
    expect(isPowerOut(tick(innWorld, { ...crowded, guests: [] }, {}))).toBe(
      true,
    )
  })

  it("leaves time to mend it before everything goes wrong at once", () => {
    expect(powerBy).toBeLessThan(pileUp)
  })
})

describe("the quiet before the end", () => {
  const frenzyWith = (minute: number, wrong: Partial<GameState> = {}) =>
    frenzyOf(innWorld, dayAt(minute, { power: { back: 1 }, ...wrong }))!

  it("comes in the evening, once nothing is wrong", () => {
    const before = frenzyWith(firstDay.quiet - 1)
    const after = frenzyWith(firstDay.quiet + 1)
    expect(before).toBeGreaterThan(0.3)
    expect(after).toBeLessThan(0.1)
    expect(after).toBeGreaterThan(0)
  })

  it("waits for the last thing to be seen to", () => {
    for (const wrong of [WINDY, DARK, MOUSY, HONKING, FLOODED])
      expect(frenzyWith(firstDay.quiet + 1, wrong)).toBeGreaterThan(0.3)
  })

  it("has nothing new go wrong in it", () => {
    const start = dayAt(firstDay.quiet)
    const states = until(start, firstDay.quiet + 20)
    expect(states.some(isPowerOut)).toBe(false)
  })
})
