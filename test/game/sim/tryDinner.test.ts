import { describe, expect, it } from "vitest"
import { actOf } from "@/src/game/sim/acts"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as config } from "@/src/game/sim/config"
import { headsOf } from "@/src/game/sim/portions"
import { stoveOf } from "@/src/game/sim/stove"
import { DINNER_TRIALS } from "@/src/game/sim/tryDinner"
import { dishOf, isDinnerOn } from "@/src/sim/dinner"
import { innWorld } from "@/src/sim/rooms"
import { minuteOf, until } from "./days"

/* The games that begin next to what there is for dinner. */

describe.each([[["ann"]], [["ann", "bob"]]])("for %j", (players) => {
  const options = { seed: 5, players }

  it("has everybody at the stove in the afternoon, with enough for any dinner", () => {
    const begins = DINNER_TRIALS["town-dinner"](innWorld, options)
    expect(stateOf(begins, innWorld)).not.toBeNull()
    for (const player of begins.players)
      expect(actOf(innWorld, begins, player, config)).toEqual({
        kind: "dinner",
      })
    const { offers } = stoveOf(begins, config)
    expect(offers.map(({ lacks }) => lacks)).toEqual([null, null, null])
    // Each takes more than the one before.
    const takes = offers.map(({ portions }) => portions)
    expect(new Set(takes).size).toBe(takes.length)
    expect(headsOf(begins).length).toBeGreaterThan(2)
  })

  it("has a feast served within a minute or so", () => {
    const begins = DINNER_TRIALS["town-feast"](innWorld, options)
    expect(stateOf(begins, innWorld)).not.toBeNull()
    expect(isDinnerOn(begins, config)).toBe(false)
    const served = until(begins, (now) => isDinnerOn(now, config), {}, 600)
    expect(dishOf(served.dinner!)).toBe("feast")
    expect(minuteOf(served) - minuteOf(begins)).toBeLessThan(20)
  })
})
