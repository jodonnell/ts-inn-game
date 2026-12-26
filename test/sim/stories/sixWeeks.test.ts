import { expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { todayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { changeHire } from "@/src/sim/hiring"
import { randomBelow, seedRandom } from "@/src/shared/sim/random"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState, type Player } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { seenTo } from "../../save/wellPlayed"
import { acted, inputOf, type Bot } from "./bot"

/*
 * Whole games of six weeks, with every step played, in which players see to the inn by magic
 * and answer whoever is in a story by chance. One takes some two minutes, so they are only
 * played if asked for, by how many: `SIX_WEEKS=3 npm run test:related -- <this file>`. The
 * days alone are gone through in calendar.test.ts, and each story is played in its own tests.
 */

const GAMES = Number(process.env.SIX_WEEKS ?? 0)
const DAYS = 6 * 7
/** How often the players do anything, in steps. */
const EVERY = 5 * CONFIG.stepsPerSecond

/** Who has gone to bed has stopped talking. */
const hushed = (player: Player): Player => {
  if (player.inBed === undefined) return player
  const { talk: _, said: __, ...rest } = player
  void [_, __]
  return rest
}

const play = (seed: number): GameState => {
  let state: GameState = {
    ...createGame(world, { seed, players: ["p1", "p2"] }),
    // An inn that lasts for as long as that: see 6.1 in the plan.
    takenBefore: 1e5,
  }
  let random = seedRandom(seed)
  const chance = (below: number) => {
    const drawn = randomBelow(random, below)
    random = drawn.random
    return drawn.value
  }
  const hiredOn = 1 + chance(6)
  let bot: Bot = {}
  let next = 0
  let day = -1
  while (todayOf(state, CONFIG) < DAYS) {
    if (state.step >= next) {
      next = state.step + EVERY
      if (chance(4) === 0) bot = { picks: [0, 1, 2, -1][chance(4)] }
      // Now and then they answer nobody.
      if (chance(20) === 0) bot = {}
      // Joan is left where she is.
      const seen = { ...seenTo(state), webs: state.webs }
      const isUp = seen.players.every(({ inBed }) => inBed === undefined)
      state = isUp
        ? acted(seen, bot)
        : { ...seen, players: seen.players.map(hushed) }
      if (todayOf(state, CONFIG) !== day) {
        day = todayOf(state, CONFIG)
        expect(stateOf(state, world)).toBe(state)
        const beats = state.stories?.beats ?? []
        // Some take the few nights that a guest stays.
        const stuck = beats.filter((beat) => !beat.over && day > beat.day + 7)
        expect(stuck).toEqual([])
        if (day === hiredOn)
          state = { ...state, handyman: changeHire(state, day) }
      }
    }
    state = tick(world, state, { p1: inputOf(state, bot) })
  }
  return state
}

it.runIf(GAMES > 0).each(Array.from({ length: GAMES || 1 }, (_, i) => i + 1))(
  "goes on for six weeks with no beat stuck, in game %i",
  (seed) => {
    const { beats } = play(seed).stories!
    // Two each week at least
    expect(beats.length).toBeGreaterThan(2 * 6)
  },
  600_000,
)
