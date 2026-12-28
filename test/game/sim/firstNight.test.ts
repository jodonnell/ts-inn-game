import { residentsIn } from "@/src/game/sim/residents"
import { describe, expect, it } from "vitest"
import type { WholeState } from "@/src/game/sim/state"
import { goOut } from "@/src/game/sim/leaving"
import { CAREFUL, CLUMSY, playTown, type Style } from "./bots"
import { atTime, begun } from "./days"

/* How hard a first night in the town is, as bots play it. */

const ONE = [CAREFUL]
const names = (styles: readonly Style[]) =>
  ["ann", "ben"].slice(0, styles.length)

describe("how hard a first night is", () => {
  const night = (styles: readonly Style[], seed: number) => {
    const evening: WholeState = atTime(begun(names(styles)), 20 * 60)
    const out = goOut(evening, { ...evening.town!, seed })
    return playTown(out, styles, 1, { isNightOnly: true })
  }
  const SEEDS = [11, 23, 35, 47, 59]

  it("can be done by who takes care, but not for nothing", () => {
    const all = SEEDS.map((seed) => night(ONE, seed))
    const home = all.filter(({ state }) => residentsIn(state.town!).length > 0)
    expect(home.length).toBeGreaterThan(SEEDS.length / 2)
    const clumsy = SEEDS.map((seed) => night([CLUMSY, CLUMSY], seed))
    const hurt = [...all, ...clumsy].map(({ nights: [{ hurt }] }) => hurt)
    expect(Math.max(...hurt)).toBeGreaterThan(0)
  }, 60_000)
})
