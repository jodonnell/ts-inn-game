import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { gameRules } from "@/src/game/session/rules"
import { airInTown } from "@/src/game/sim/airTryOut"
import { openingInTown, SKIP_OPENING } from "@/src/game/sim/opening"
import type { WholeState } from "@/src/game/sim/state"
import { RESIDENT_TRIALS } from "@/src/game/sim/tryResidents"
import { RESCUED } from "@/src/outside/town/sim/place"
import { isSurging } from "@/src/game/sim/surge"
import { tick } from "@/src/game/sim/tick"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { isFurther } from "@/src/shared/sim/state"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { CAREFUL, CLUMSY, playTown } from "../sim/bots"
import { begun, pressing, withAt, withTown } from "../sim/days"
import { inputFor } from "../sim/openingPlayer"

/*
 * A game with a town goes on from what is saved as if it had never been left. Bots play it, and
 * a second one is saved and loaded again and again while the same is done in it. So whatever
 * is new in the state is looked at here too, once it comes up in play.
 */

const { stateOf } = gameRules

const reloaded = (state: WholeState): WholeState => {
  const read = readSave(writeSave(state), stateOf)
  if (!read.ok) throw new Error(`It can't be loaded: ${read.problem}`)
  return read.state as WholeState
}

/** Every so many steps, which is never at the same time of a second. */
const APART = 97

/** Is given each step of a game, and plays another one along with it. */
const alongside = (first: WholeState) => {
  let other = reloaded(first)
  let steps = 0
  let wasOpen = false
  const seen = { out: 0, inn: 0, apart: 0, carries: 0, opens: 0 }
  return {
    seen,
    follow(state: WholeState, inputs: Inputs) {
      other = tick(innWorld, other, inputs)
      steps += 1
      const isOpen = Object.keys(state.town?.looks ?? {}).length > 0
      const opens = isOpen && !wasOpen
      wasOpen = isOpen
      // Selling and unpacking take the bots only a moment
      if (steps % APART > 0 && !opens) return
      expect(other).toStrictEqual(state)
      // Also what is only in another order, as rules go through things in turn
      expect(JSON.stringify(other)).toBe(JSON.stringify(state))
      other = reloaded(other)
      const { fighters = {} } = state.yard ?? {}
      const { packs = {} } = state.town ?? {}
      if (Object.values(packs).some((pack) => pack.length > 0))
        seen.carries += 1
      if (opens) seen.opens += 1
      const out = Object.keys(fighters).length
      if (out === 0) seen.inn += 1
      else if (out === state.players.length) seen.out += 1
      else seen.apart += 1
    },
  }
}

const TIMEOUT = 300_000

describe.each([[["p1"]], [["p1", "p2"]]])("a game of %j", (ids) => {
  it("goes on from anywhere in the opening", () => {
    let state = openingInTown(innWorld, { seed: 5, players: ids })
    const skipping = { ...NO_INPUT, choice: SKIP_OPENING }
    const skipped = tick(
      innWorld,
      state,
      Object.fromEntries(ids.map((id) => [id, skipping])),
    )
    expect(skipped.town!.opening).toBeUndefined()
    const { follow, seen } = alongside(state)
    for (let i = 0; i < 20 * 400 && state.town!.opening; i += 1) {
      const inputs = Object.fromEntries(
        ids.map((id, each) => [id, inputFor(state, id, each === 0)]),
      )
      const next = tick(innWorld, state, inputs)
      // Also as its steps begin at 0 again, or an older copy would take the place of this
      expect(isFurther(next, state)).toBe(true)
      // Who has skipped it is further than anybody who is still in it
      if (next.town!.opening) expect(isFurther(skipped, next)).toBe(true)
      state = next
      follow(state, inputs)
    }
    expect(state.town!.opening).toBeUndefined()
    expect(seen.out).toBeGreaterThan(0)
    expect(seen.inn).toBeGreaterThan(0)
  })

  it(
    "goes on from anywhere in some days and trips",
    () => {
      // Their backpacks have something to sell, and to put into the chest.
      const pack = (["wood", "tins"] as const).map((what, x) => ({
        ...{ what, x: 2 * x, y: 0 },
      }))
      const packs = Object.fromEntries(ids.map((id) => [id, pack]))
      const first = withTown(begun(ids), { packs })
      const { follow, seen } = alongside(first)
      const styles = [CAREFUL, CLUMSY].slice(0, ids.length)
      playTown(first, styles, 2, { onStep: follow, isPlain: true })
      expect(seen.out).toBeGreaterThan(0)
      expect(seen.inn).toBeGreaterThan(0)
      expect(seen.carries).toBeGreaterThan(0)
      expect(seen.opens).toBeGreaterThan(0)
    },
    TIMEOUT,
  )

  it(
    "goes on from anywhere while there is no air left, and once it has cleared",
    () => {
      const event = "town-no-air"
      let state = airInTown(innWorld, { seed: 5, players: ids, event })
      const { follow } = alongside(state)
      const next = () => {
        state = tick(innWorld, state, {})
        follow(state, {})
      }
      const from = state.step
      while (state.town!.airing === undefined) {
        expect(state.step - from).toBeLessThan(CONFIG.stepsPerDay)
        next()
      }
      const clears = state.town!.airing!
      while (state.step < clears + 3 * APART) next()
      expect(state.town!.airing).toBeUndefined()
    },
    TIMEOUT,
  )

  it(
    "goes on from anywhere where somebody lives for good",
    () => {
      const begin = RESIDENT_TRIALS["town-residents"]
      let state = begin(innWorld, { seed: 5, players: ids })
      const { armorer } = state.town!.residents
      const [who] = ids
      state = withAt(state, armorer!.place, who)
      const { follow } = alongside(state)
      const lines = new Set<string>()
      for (let i = 0; i < CONFIG.stepsPerDay / 2; i += 1) {
        // It is opened, and then something is made there.
        const inputs =
          i % 20 === 0
            ? { [who]: pressing }
            : i % 20 === 15
              ? { [who]: { ...NO_INPUT, choice: "make mend" } }
              : {}
        state = tick(innWorld, state, inputs)
        follow(state, inputs)
        const { line } = state.town!.talks[who] ?? {}
        if (line) lines.add(line)
      }
      expect(lines).toContain("armorerMends")
      expect(Object.values(state.livedIn!).toSorted()).toEqual([...RESCUED])
    },
    TIMEOUT,
  )

  it("goes on from anywhere before a surge and in it", () => {
    const event = "town-surge"
    let state = airInTown(innWorld, { seed: 5, players: ids, event })
    const { follow } = alongside(state)
    let surging = 0
    for (let i = 0; i < 1500; i += 1) {
      state = tick(innWorld, state, {})
      follow(state, {})
      if (isSurging(state)) surging += 1
    }
    expect(surging).toBeGreaterThan(APART)
  })
})
