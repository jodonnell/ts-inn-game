import { describe, expect, it } from "vitest"
import { CONFIG, type Config } from "@/src/sim/config"
import { stepsIn } from "@/src/sim/clock"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { EAGER, morning } from "./downstairs"
import { withHelenIn } from "./helenSits"
import { minutesOf } from "./saturday"

/*
 * Whoever sends somebody to a seat in the lobby minds everybody who has one: also those of
 * a story, who are no guests, and the guests of a wedding.
 */

/** The seats that guests have got. */
const got = ({ guests }: GameState) => guests.flatMap(({ seat }) => seat ?? [])

/** The last state before somebody got a seat, and the first one after. */
const untilSeated = (start: GameState, minutes: number, config: Config) => {
  let before = start
  for (let i = 0; i < stepsIn(minutes, CONFIG); i += 1) {
    const after = tick(world, before, {}, config)
    if (got(after).length > got(before).length) return { before, after }
    before = after
  }
  throw new Error("Nobody got a seat")
}

describe("a guest who goes to a seat in the lobby", () => {
  it("leaves those of a wedding, and of somebody of a story", () => {
    // Anybody who sits down for a while: see sitting.ts.
    const { before, after } = untilSeated(morning(), 180, EAGER)
    const [seat] = got(after)
    const { step } = before
    // So long before it, those who only sit down may still have the others.
    const hour = minutesOf(before) + 2 * CONFIG.wedding.keepsFree
    const wedding = { booked: step, hour, seats: [{ seat, since: step }] }
    for (const start of [{ ...before, wedding }, withHelenIn(before, seat)]) {
      const taken = untilSeated(start, 1, EAGER).after
      expect(got(taken)).not.toContain(seat)
    }
  })
})
