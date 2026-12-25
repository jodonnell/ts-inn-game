import { expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { stepTroubles } from "@/src/sim/troubles"
import { frozenTick } from "./frozen"
import { at, DAY, fridayNight, HOUR } from "./saturday"

const { troubles: rules, arrivals, named } = CONFIG
const DAYS = Array.from({ length: 200 }, (_, i) => rules.fromDay + i)
const DAY_OF_HIS = rules.fromDay

/** What is drawn on each of these days, of one game. */
const drawn = () => {
  let state = createGame(world, { seed: 1, players: ["ann"] })
  return DAYS.map((day) => {
    const morning = at(state, day * DAY + CONFIG.newDay + 1)
    state = { ...morning, ...stepTroubles(world, morning, CONFIG) }
    return state.troubles
  })
}

it("is drawn for some of the later days, on which nothing else goes wrong", () => {
  const his = drawn().filter(({ edgar }) => edgar)
  const share = (100 * his.length) / DAYS.length
  expect(share).toBeGreaterThan(rules.edgar.percent * 0.5)
  expect(share).toBeLessThan(rules.edgar.percent * 1.5)
  for (const { rain, mouseAt } of his)
    expect([rain, mouseAt]).toEqual([undefined, undefined])
})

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
      ...{ random: 1, day: DAY_OF_HIS },
      ...(isHis && { edgar: true as const }),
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

it("is the first who comes in on such a day, and nobody after him", () => {
  const one = onceThereAre(1, before())
  const [edgar] = one.guests
  const { personality, trait, purpose, nights, look } = named.edgar
  expect(edgar).toMatchObject({
    ...{ named: "edgar", personality, trait, purpose, look },
    ...{ cameOn: DAY_OF_HIS, checksOut: DAY_OF_HIS + nights },
  })
  expect(one.troubles).toEqual({ random: 1, day: DAY_OF_HIS })
  expect(stateOf(one, world)).toBe(one)
  const two = onceThereAre(2, one)
  expect(two.guests.map((guest) => guest.named)).toEqual(["edgar", undefined])
})

it("isn't anybody on another day, nor while he is still there", () => {
  const [other] = onceThereAre(1, before(false)).guests
  expect(other.named).toBeUndefined()
  expect(other.look).not.toBe(named.edgar.look)
  const one = onceThereAre(1, before())
  const again = { ...one, troubles: { ...one.troubles, edgar: true as const } }
  const two = onceThereAre(2, again)
  expect(two.guests.map((guest) => guest.named)).toEqual(["edgar", undefined])
})
