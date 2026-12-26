import { beforeAll, describe, expect, it } from "vitest"
import type { GameState } from "@/src/sim/state"
import { RECOVERY } from "@/src/sim/town/gives"
import { goOut } from "@/src/sim/town/leaving"
import { CAREFUL, CLUMSY, playTown, type Log, type Style } from "./bots"
import { atTime, begun } from "./days"

/* The town as bots play it: whether the loop closes, and how hard the nights are. */

const ONE = [CAREFUL]
const TWO = [CAREFUL, CLUMSY]
const WELL = { isUp: true, thanked: true }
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

  it("gets the guest who was hurt well again", () => {
    // They have had their medicine by the last day, and are up two days after it.
    const { since, isUp, thanked } = town().patient
    expect(since).toBeDefined()
    if (nights > RECOVERY.days) expect({ isUp, thanked }).toEqual(WELL)
  })
})

describe("how hard a first night is", () => {
  const night = (styles: readonly Style[], seed: number) => {
    const evening: GameState = atTime(begun(names(styles)), 20 * 60)
    const out = goOut(evening, { ...evening.town!, seed })
    return playTown(out, styles, 1, { isNightOnly: true })
  }
  const SEEDS = [11, 23, 35]

  it("can be done by who takes care, but costs who doesn't", () => {
    const careful = SEEDS.map((seed) => night(ONE, seed))
    const clumsy = SEEDS.map((seed) => night([CLUMSY], seed))
    const home = (all: readonly Log[]) =>
      all.filter(({ bakerOn }) => bakerOn !== null).length
    const hurt = (all: readonly Log[]) =>
      all.reduce((sum, { nights: [{ hurt: each }] }) => sum + each, 0)
    expect(home(careful)).toBeGreaterThan(SEEDS.length / 2)
    expect(home(careful)).toBeGreaterThanOrEqual(home(clumsy))
    expect(hurt(clumsy)).toBeGreaterThan(hurt(careful))
  }, 60_000)
})
