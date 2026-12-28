import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { gameRules } from "@/src/game/session/rules"
import { airInTown } from "@/src/game/sim/airTryOut"
import { openingInTown } from "@/src/game/sim/opening"
import type { WholeState } from "@/src/game/sim/state"
import { isSurging } from "@/src/game/sim/surge"
import { tick } from "@/src/game/sim/tick"
import type { Inputs } from "@/src/shared/sim/input"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { CAREFUL, CLUMSY, playTown } from "../sim/bots"
import { begun } from "../sim/days"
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
  const seen = { out: 0, inn: 0, apart: 0 }
  return {
    seen,
    follow(state: WholeState, inputs: Inputs) {
      other = tick(innWorld, other, inputs)
      steps += 1
      if (steps % APART > 0) return
      expect(other).toStrictEqual(state)
      // Also what is only in another order, as rules go through things in turn
      expect(JSON.stringify(other)).toBe(JSON.stringify(state))
      other = reloaded(other)
      const { fighters = {} } = state.yard ?? {}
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
    const { follow, seen } = alongside(state)
    for (let i = 0; i < 20 * 400 && state.town!.opening; i += 1) {
      const inputs = Object.fromEntries(
        ids.map((id, each) => [id, inputFor(state, id, each === 0)]),
      )
      state = tick(innWorld, state, inputs)
      follow(state, inputs)
    }
    expect(seen.out).toBeGreaterThan(0)
    expect(seen.inn).toBeGreaterThan(0)
  })

  it(
    "goes on from anywhere in some days and trips",
    () => {
      const first = begun(ids)
      const { follow, seen } = alongside(first)
      const styles = [CAREFUL, CLUMSY].slice(0, ids.length)
      playTown(first, styles, 2, { onStep: follow, isPlain: true })
      expect(seen.out).toBeGreaterThan(0)
      expect(seen.inn).toBeGreaterThan(0)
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
