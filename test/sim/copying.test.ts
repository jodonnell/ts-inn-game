import { expect, it, vi } from "vitest"
import { stepLuggage } from "@/src/sim/awaiting"
import { letBatIn, stepBat } from "@/src/sim/bat"
import { stepRoused } from "@/src/sim/bedtime"
import { stepBedWaits } from "@/src/sim/brokenBed"
import { stepCheckOuts } from "@/src/sim/checkingOut"
import { CONFIG } from "@/src/sim/config"
import { stepDog } from "@/src/sim/dog"
import { withGoodsPutAway } from "@/src/sim/goods"
import { stepJobs } from "@/src/sim/jobs"
import { stepKaraoke } from "@/src/sim/karaoke"
import { litterIn } from "@/src/sim/litter"
import { stepPriscilla } from "@/src/sim/priscilla"
import { innWorld as world } from "@/src/sim/rooms"
import { stepSeance } from "@/src/sim/seance"
import { shared, withChanges } from "@/src/sim/shared"
import { stepSitting } from "@/src/sim/sitting"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { airOut } from "@/src/sim/stench"
import { callOut, keepPromises } from "@/src/sim/talking"
import { stepThiefWaits } from "@/src/sim/thief"
import { tick } from "@/src/sim/tick"
import { stepTwoSingers } from "@/src/sim/twoSingers"
import { stepWalker } from "@/src/sim/walkingWasher"

/*
 * There are over a hundred rules, and nearly none has anything to do in most steps. One that
 * copies a guest, with all that is known of them, only to find that nothing is up with them
 * takes longer than one that looks first: all of them together once took most of a step.
 */

/** Who is copied, by their id, once for each time that all there is of them is asked for. */
const watching = () => {
  const copied: string[] = []
  const watched = (guest: Guest): Guest =>
    new Proxy(guest, {
      ownKeys(them) {
        copied.push(them.id)
        return Reflect.ownKeys(them)
      },
    })
  return { copied, watched }
}

it("copies nobody to whom nothing happens in a step", () => {
  let state = createGame(world, { seed: 1, players: ["ann", "bob"] })
  let unchanged = 0
  for (let i = 0; i < 200; i += 1) {
    const { copied, watched } = watching()
    const guests = state.guests.map(watched)
    const next = tick(world, { ...state, guests }, {})
    const same = guests.filter((guest) => next.guests.includes(guest))
    expect(
      same.map(({ id }) => id).filter((id) => copied.includes(id)),
    ).toEqual([])
    unchanged += same.length
    state = tick(world, state, {})
  }
  expect(unchanged).toBeGreaterThan(0)
})

/** A game a few steps on, in which nothing much is up yet. */
const quiet = (): GameState => {
  const game = createGame(world, { seed: 1, players: ["ann"] })
  return tick(world, game, {})
}

it.each<[string, (state: GameState) => unknown]>([
  ["airOut", (state) => airOut(world, state, CONFIG)],
  ["callOut", (state) => callOut(world, state, state.step, CONFIG)],
  ["keepPromises", (state) => keepPromises(world, state, state)],
  ["letBatIn", (state) => letBatIn(world, state, CONFIG)],
  ["litterIn", (state) => litterIn(world, state, "lobby")],
  ["stepBat", (state) => stepBat(world, state.players, state, CONFIG)],
  ["stepCheckOuts", (state) => stepCheckOuts(world, state, CONFIG)],
  ["stepBedWaits", (state) => stepBedWaits(world, state, CONFIG)],
  ["stepDog", (state) => stepDog(world, state, state, CONFIG)],
  ["stepKaraoke", (state) => stepKaraoke(world, state, CONFIG)],
  ["stepLuggage", (state) => stepLuggage(world, state, CONFIG)],
  ["stepPriscilla", (state) => stepPriscilla(world, state, CONFIG)],
  ["stepRoused", (state) => stepRoused(state, CONFIG)],
  ["stepSeance", (state) => stepSeance(world, state, [], CONFIG)],
  ["stepSitting", (state) => stepSitting(world, state, CONFIG)],
  ["stepThiefWaits", (state) => stepThiefWaits(state, CONFIG)],
  ["stepTwoSingers", (state) => stepTwoSingers(state, CONFIG)],
  ["stepWalker", (state) => stepWalker(world, state, [], CONFIG)],
  ["withGoodsPutAway", (state) => withGoodsPutAway(state, CONFIG)],
])("doesn't copy all of a state in which nothing is up: %s", (_, rule) => {
  let copies = 0
  const state = new Proxy(quiet(), {
    ownKeys(all) {
      copies += 1
      return Reflect.ownKeys(all)
    },
  })
  rule(state)
  expect(copies).toBe(0)
})

it("keeps a list, or a record, in which all is the same", () => {
  const [one, other] = [{ a: 1 }, { a: 1 }]
  for (const [old, next, isSame] of [
    ...([
      [[one, other], [one, other], true],
      [[], [], true],
      [[one, other], [other, one], false],
      [[one, other], [one], false],
      [[one], [one, other], false],
      [[NaN], [NaN], false],
    ] as const),
    ...([
      [{ one, other }, { other, one }, true],
      [{ one }, { one, other }, false],
      [{ one, other }, { one }, false],
      [{ one: undefined }, { other: undefined }, false],
    ] as const),
  ])
    expect(shared<object>(old, next)).toBe(isSame ? old : next)
})

it("compares lists one by one, without a list of their keys", () => {
  const keys = vi.spyOn(Object, "keys")
  shared([1, 2], [1, 2])
  const calls = keys.mock.calls.length
  keys.mockRestore()
  expect(calls).toBe(0)
})

it("changes a state only if something in it is another", () => {
  const state = { a: 1, b: { c: 1 } }
  expect(withChanges(state, {})).toBe(state)
  expect(withChanges(state, { a: 1, b: state.b })).toBe(state)
  expect(withChanges(state, { a: 2 })).toEqual({ a: 2, b: { c: 1 } })
})

it("puts no list of all fixtures together while nobody works on any", () => {
  const { fixtures, mud, innOwns } = quiet()
  const lists = vi.spyOn(Object, "fromEntries")
  const jobs = stepJobs(world, { fixtures, mud, innOwns }, [], CONFIG)
  const calls = lists.mock.calls.length
  lists.mockRestore()
  expect(jobs.fixtures).toBe(fixtures)
  expect(calls).toBe(0)
})
