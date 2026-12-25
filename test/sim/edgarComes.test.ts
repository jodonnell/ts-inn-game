import { expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG, type TimeRange } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import { frozenTick } from "./frozen"
import { at, DAY, fridayNight, HOUR } from "./saturday"

const { troubles: rules, arrivals, named } = CONFIG
const DAY_OF_HIS = rules.fromDay

/** An inn without guests on a day of his, as two are about to come in, one by one. */
const before = (isHis = true): GameState => {
  const night = fridayNight(world)
  const first = DAY_OF_HIS * DAY + 12 * HOUR
  const keys = Object.fromEntries(
    Object.keys(night.keys).map((room) => [room, "rack" as const]),
  )
  return {
    ...{ ...at(night, first - 1), guests: [], keys },
    troubles: {
      ...{ random: 1, day: DAY_OF_HIS, due: [], seen: [] },
      ...(isHis && { named: ["edgar"] as const }),
    },
    arrivals: {
      ...{ day: DAY_OF_HIS, came: 0 },
      due: [first, first + arrivals.later.apart],
    },
  }
}
const onceThereAre = (count: number, start: GameState) => {
  let state = start
  for (let i = 0; state.guests.length < count; i += 1) {
    if (i > 3000) throw new Error("Nobody comes")
    state = frozenTick(world, state)
  }
  return state
}

it("begins before anybody comes in on its day, and has him as the first", () => {
  const { edgar } = Object.fromEntries(
    LATER_EVENTS.map((event) => [event.id, event]),
  )
  const { to } = edgar.comes as TimeRange
  expect(to).toBeLessThanOrEqual(arrivals.later.comes.from)
  const begun = edgar.start(world, before(false), CONFIG)
  expect(begun).toEqual(before())
  // Nor again while he is there
  const there = onceThereAre(1, begun)
  expect(edgar.start(world, there, CONFIG)).toBe(there)
})

it("is the first who comes in on such a day, and nobody after him", () => {
  const one = onceThereAre(1, before())
  const [edgar] = one.guests
  const { personality, trait, purpose, nights, look } = named.edgar
  expect(edgar).toMatchObject({
    ...{ named: "edgar", personality, trait, purpose, look },
    ...{ cameOn: DAY_OF_HIS, checksOut: DAY_OF_HIS + nights! },
  })
  expect(one.troubles).toEqual(before(false).troubles)
  expect(stateOf(one, world)).toBe(one)
  const two = onceThereAre(2, one)
  expect(two.guests.map((guest) => guest.named)).toEqual(["edgar", undefined])
})

it("isn't anybody on another day, nor while he is still there", () => {
  const [other] = onceThereAre(1, before(false)).guests
  expect(other.named).toBeUndefined()
  expect(other.look).not.toBe(named.edgar.look)
  const one = onceThereAre(1, before())
  const again = {
    ...one,
    troubles: { ...one.troubles, named: ["edgar"] as const },
  }
  const two = onceThereAre(2, again)
  expect(two.guests.map((guest) => guest.named)).toEqual(["edgar", undefined])
})
