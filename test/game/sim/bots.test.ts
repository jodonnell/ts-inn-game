import { beforeAll, describe, expect, it } from "vitest"
import { dayOf, timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { RECOVERY } from "@/src/outside/town/sim/gives"
import { CAREFUL, CLUMSY, playTown, type Log, type Style } from "./bots"
import { begun } from "./days"

/* The town as bots play it: whether the loop closes. How hard the nights are is in firstNight.test.ts. */

const ONE = [CAREFUL]
const SEEDS = [5, 6, 7, 8]
const TWO = [CAREFUL, CLUMSY]
const names = (styles: readonly Style[]) =>
  ["ann", "ben"].slice(0, styles.length)

describe.each([
  ["one", ONE, 3],
  ["two", TWO, 3],
] as const)("some days and nights of %s", (_, styles, nights) => {
  let log: Log
  beforeAll(() => {
    log = playTown(begun(names(styles)), styles, nights, { isQuiet: true })
  }, 60_000)
  const town = () => log.state.town!

  it("gets them outside within five minutes", () => {
    expect(log.untilOut).toBeLessThan(5 * 60)
  })

  it("brings the baker home on the first night or the second as often as not", () => {
    // Whoever is shot at twice runs back, and is fetched later.
    const all = SEEDS.map(
      (seed) =>
        playTown(begun(names(styles), seed), styles, 2, { isNightOnly: true })
          .bakerOn,
    )
    const soon = all.filter((night) => night !== null && night <= 2)
    expect(soon.length).toBeGreaterThanOrEqual(SEEDS.length / 2)
  }, 120_000)

  it("brings the baker home in the end, who thanks them", () => {
    expect(town().baker).toBeDefined()
    expect(town().thanked.toSorted()).toEqual(names(styles))
  })

  it("has guests buy the bread, and tells of somewhere to go next", () => {
    expect(town().bread?.day).toBeDefined()
    expect(town().heard).toContain("villa")
    expect(town().nights).toBe(nights)
  })

  it("gets the guest who was hurt their medicine, who is up again in time", () => {
    const { since, isUp } = town().patient!
    expect(since).toBeDefined()
    const today = dayOf(timeOf(log.state, CONFIG), CONFIG)
    expect(isUp ?? false).toBe(today - since! >= RECOVERY.days)
  })
})
