import { describe, expect, it } from "vitest"
import { gameRules } from "@/src/game/session/rules"
import {
  afternoonInTown,
  firstTripInTown,
  nightInTown,
} from "@/src/game/sim/begin"
import { lateFever } from "@/src/game/sim/feverTryOut"
import { openingInTown } from "@/src/game/sim/opening"
import type { WholeState } from "@/src/game/sim/state"
import { RESIDENT_TRIALS } from "@/src/game/sim/tryResidents"
import { SCRUBBER_TRIALS } from "@/src/game/sim/tryScrubber"
import { WING_TRIALS } from "@/src/game/sim/tryWing"
import type { GameOptions } from "@/src/sim/createGame"
import { innWorld } from "@/src/sim/rooms"
import { busyBodies } from "./busyBodies"
import { withTown } from "./days"
import { whatIf } from "./whatIf"

/*
 * Whatever a game comes to has to be let through as it is saved and read again, or sent to a
 * friend's window. So this has players do whatever comes up for a while, and has what comes of
 * it checked all along, also if the air ran out just then, somebody fell ill or all went out.
 * What is refused is a bug of the check, or of the rule that made it: give each a test of its
 * own in checked.test.ts. To search for more, raise SEEDS and the steps for a while.
 */

const SEEDS = [2]
/** Every so many steps the state is checked, and what it would come to if something happened. */
const EVERY = 9
const WHAT_IF_EVERY = 100

/** How each begins, and for how many steps it is played. */
const GAMES: Readonly<
  Record<string, readonly [(options: GameOptions) => WholeState, number]>
> = {
  "without a town": [(options) => gameRules.begin(options), 300],
  "from the opening on": [(options) => openingInTown(innWorld, options), 300],
  "from an afternoon on, with guests who phone for all they want": [
    (options) =>
      withTown(afternoonInTown(innWorld, { ...options, hasKitchen: true }), {
        luxuries: true,
      }),
    1400,
  ],
  "on the first trip": [(options) => firstTripInTown(innWorld, options), 200],
  "outside at night": [(options) => nightInTown(innWorld, options), 300],
  "with somebody ill in bed": [(options) => lateFever(innWorld, options), 300],
  "as the way into the wing is cleared": [
    (options) => WING_TRIALS["town-wing"](innWorld, options),
    300,
  ],
  "with the wing won back, and its rooms to build": [
    (options) => WING_TRIALS["town-wing-open"](innWorld, options),
    300,
  ],
  "with all that makes the scrubber better": [
    (options) => SCRUBBER_TRIALS["town-scrubber"](innWorld, options),
    300,
  ],
  "with all who can live at the inn": [
    (options) => RESIDENT_TRIALS["town-staff"](innWorld, options),
    300,
  ],
  "with somebody who comes back": [
    (options) => RESIDENT_TRIALS["town-judith-2"](innWorld, options),
    300,
  ],
  "with a wish of somebody who lives there": [
    (options) => RESIDENT_TRIALS["town-basil-2"](innWorld, options),
    300,
  ],
}

const isRight = (state: WholeState) =>
  gameRules.stateOf(JSON.parse(JSON.stringify(state))) !== null

/** What was refused, and after how many steps. */
const refusedIn = (first: WholeState, seed: number, steps: number) => {
  const play = busyBodies(seed, { cheats: true, leaves: true })
  const refused: string[] = []
  const look = (state: WholeState, what: string) => {
    if (!isRight(state)) refused.push(what)
  }
  let state = first
  for (let i = 0; i <= steps; i += 1) {
    const inputs = play(state)
    if (i % EVERY === 0) look(state, `seed ${seed}, step ${i}`)
    if (i % WHAT_IF_EVERY === 0)
      for (const [what, next] of whatIf(state, inputs))
        look(next, `seed ${seed}, step ${i}, if ${what}`)
    state = gameRules.tick(state, inputs)
  }
  return refused
}

describe.each([
  ["alone", ["ann"]],
  ["for two", ["ann", "bob"]],
] as const)("a game %s", (_, players) => {
  it.each(Object.entries(GAMES))(
    "is let through all along %s",
    (_, [begin, steps]) => {
      const refused = SEEDS.flatMap((seed) =>
        refusedIn(begin({ seed, players }), seed, steps),
      )
      expect(refused).toEqual([])
    },
  )
})
