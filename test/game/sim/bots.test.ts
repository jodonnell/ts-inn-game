import { beforeAll, describe, expect, it } from "vitest"
import { dayOf, timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import type { WholeState } from "@/src/game/sim/state"
import { RECOVERY } from "@/src/outside/town/sim/gives"
import { goOut } from "@/src/game/sim/leaving"
import { CAREFUL, CLUMSY, playTown, type Log, type Style } from "./bots"
import { atTime, begun } from "./days"

/* The town as bots play it: whether the loop closes, and how hard the nights are. */

const ONE = [CAREFUL]
const TWO = [CAREFUL, CLUMSY]
const names = (styles: readonly Style[]) =>
  ["ann", "ben"].slice(0, styles.length)

describe.each([
  ["one", ONE, 3],
  ["two", TWO, 2],
] as const)("some days and nights of %s", (_, styles, nights) => {
  let log: Log
  beforeAll(() => {
    log = playTown(begun(names(styles)), styles, nights)
  }, 60_000)
  const town = () => log.state.town!

  it("gets them outside within five minutes", () => {
    expect(log.untilOut).toBeLessThan(5 * 60)
  })

  it("brings the baker home on the first night or the second, who thanks them", () => {
    expect(log.bakerOn).toBeLessThanOrEqual(2)
    expect(town().baker).toBeDefined()
    expect(town().thanked.toSorted()).toEqual(names(styles))
  })

  it("has guests buy the bread, and tells of somewhere to go next", () => {
    expect(town().bread?.day).toBeDefined()
    expect(town().heard).toContain("villa")
    expect(town().nights).toBe(nights)
  })

  it("gets the guest who was hurt their medicine, who is up again in time", () => {
    const { since, isUp } = town().patient
    expect(since).toBeDefined()
    const today = dayOf(timeOf(log.state, CONFIG), CONFIG)
    expect(isUp ?? false).toBe(today - since! >= RECOVERY.days)
  })
})

describe("how hard a first night is", () => {
  const night = (styles: readonly Style[], seed: number) => {
    const evening: WholeState = atTime(begun(names(styles)), 20 * 60)
    const out = goOut(evening, { ...evening.town!, seed })
    return playTown(out, styles, 1, { isNightOnly: true })
  }
  const SEEDS = [11, 23, 35, 47, 59]

  it("can be done by who takes care, but not for nothing", () => {
    const all = SEEDS.map((seed) => night(ONE, seed))
    const home = all.filter(({ bakerOn }) => bakerOn !== null)
    expect(home.length).toBeGreaterThan(SEEDS.length / 2)
    const clumsy = night([CLUMSY, CLUMSY], SEEDS[0])
    const hurt = [...all, clumsy].map(({ nights: [{ hurt }] }) => hurt)
    expect(Math.max(...hurt)).toBeGreaterThan(0)
  }, 60_000)
})
