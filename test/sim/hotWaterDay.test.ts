import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { dayOf, timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { hotWaterDay } from "@/src/sim/hotWaterDay"
import { innWorld as world } from "@/src/sim/rooms"
import { isAboutShower } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"

describe("a game that begins shortly before the hot water runs short", () => {
  it.each([1, 2, 3])(
    "is a sound one, with enough guests to ask: %i",
    (seed) => {
      const start = hotWaterDay(world, { seed, players: ["ann", "ben"] })
      const { water } = start.troubles
      expect(stateOf(start, world)).toBe(start)
      expect(dayOf(timeOf(start, CONFIG), CONFIG)).toBe(CONFIG.troubles.fromDay)
      expect(timeOf(start, CONFIG)).toBeLessThan(water!.from)
      const asked = new Set<string>()
      for (let state = start; timeOf(state, CONFIG) < water!.until;) {
        state = tick(world, state, {})
        for (const guest of state.guests)
          if (isAboutShower(guest)) asked.add(guest.id)
      }
      expect(asked.size).toBeGreaterThan(CONFIG.troubles.hotWater.atOnce)
    },
  )
})
