import { describe, expect, it } from "vitest"
import { airIs, airOf, isScrubbing, stepAir } from "@/src/game/sim/air"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { FILTER } from "@/src/game/sim/events/numbers"
import { TANK } from "@/src/game/sim/generator"
import type { WholeState } from "@/src/game/sim/state"
import { innWorld } from "@/src/sim/rooms"
import { after, atTime, begun, withTown } from "./days"
import { withSteps } from "./scrubbers"

/* What each step does that the scrubber is made better by. How it is built is in projects.test.ts. */

const HOUR = CONFIG.stepsPerDay / 24
/** At noon of the next day, with or without anything in the tank. */
const inn = (tank: number, players = ["ann"]): WholeState =>
  atTime(withTown(begun(players), { tank }), (24 + 12) * 60)
const lit = inn(TANK.can)
const dark = after(inn(0), 1)
/** The same with so many steps done before that. */
const darkWith = (many: number) => after(withSteps(inn(0), many), 1)

/** For how many hours the air is still good from now on, if nobody does anything. */
const goodFor = (state: WholeState): number => {
  let [now, hours] = [state, 0]
  while (airIs(now) === "good" && hours < 48) {
    now = { ...stepAir(now, CONFIG, HOUR), step: now.step + HOUR }
    hours += 1
  }
  return hours
}

describe("a bigger filter", () => {
  it("has the air stay good for twice as long without power", () => {
    expect(goodFor(darkWith(1))).toBe(2 * goodFor(darkWith(0)))
  })

  it("has as much more to clear as it holds, up to that and no further", () => {
    const [small, big] = [0, 1].map((many) => airOf(withSteps(lit, many)))
    expect(big).toBeGreaterThan(small)
    const bad = withSteps(withTown(lit, { air: small }), 1)
    expect(airOf(after(bad, 5))).toBeGreaterThan(small)
    const good = stepAir(bad, CONFIG, big)
    expect(airOf(good)).toBe(big)
    expect(good.town).not.toHaveProperty("air")
  })

  it("does nothing for air that is bad already before it has power", () => {
    const bad = withTown(dark, { air: 100 })
    expect(airOf(withSteps(bad, 1))).toBe(airOf(bad))
  })

  it("comes from a friend's window only with as much air as it holds", () => {
    const small = airOf(withSteps(lit, 0))
    const isRight = (many: number, air: number) =>
      stateOf(withSteps(withTown(lit, { air }), many), innWorld) !== null
    expect(isRight(1, small)).toBe(true)
    expect(isRight(0, small)).toBe(false)
    expect(isRight(1, airOf(withSteps(lit, 1)))).toBe(false)
  })

  it("coughs for twice as long before it stands still, and is told to only then", () => {
    const full = (many: number, since: number) =>
      after(
        withSteps(
          withTown(lit, {
            events: { filter: { since: lit.step - since, work: 0 } },
          }),
          many,
        ),
        1,
      )
    const runs = full(1, FILTER.grace + 5)
    expect(isScrubbing(full(0, FILTER.grace + 5))).toBe(false)
    expect(isScrubbing(runs)).toBe(true)
    expect(runs.town!.events!.note?.id).not.toBe("filterStands")
    const stands = full(1, 2 * FILTER.grace)
    expect(isScrubbing(stands)).toBe(false)
    expect(stands.town!.events!.note!.id).toBe("filterStands")
  })
})
