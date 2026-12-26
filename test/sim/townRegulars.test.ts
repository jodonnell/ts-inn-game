import { describe, expect, it } from "vitest"
import { LODGERS } from "@/src/render/lodgers"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import type { RegularId } from "@/src/sim/config/bar"
import type { LineId } from "@/src/sim/dialogue"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { REGULARS } from "@/src/sim/townRegulars"
import {
  emptyEvening,
  last,
  only,
  playUntil,
  SATURDAY,
  sitting,
  townIn,
  townRules,
} from "./townNight"

/* A few of the town come again and again, and have a name and lines of their own. */

const { regulars } = CONFIG.bar.town
const ids = Object.keys(regulars) as RegularId[]
const rules = townRules({ come: only(8), pairs: 0, regularly: 100 })

/** All who came from one state on, by their ids, with what they said and ordered. */
const seenIn = (states: readonly GameState[]) => {
  const people = states.flatMap(townIn)
  return ids.map((id) => {
    const theirs = people.filter(({ regular }) => regular === id)
    return {
      id,
      visits: new Set(theirs.map((who) => who.id)).size,
      looks: new Set(theirs.map(({ look }) => look)),
      wants: new Set(theirs.flatMap(({ bar }) => bar.wants ?? [])),
      said: new Set<LineId>(theirs.flatMap(({ says }) => says?.line ?? [])),
    }
  })
}

describe("the regulars", () => {
  const evening = playUntil(emptyEvening(), () => false, rules)
  const seen = seenIn(evening)

  it("come once in an evening at most, and look like nobody else", () => {
    expect(ids.length).toBeGreaterThan(1)
    for (const { id, visits, looks } of seen) {
      expect(visits).toBe(1)
      expect([...looks]).toEqual([regulars[id].look])
      expect(LODGERS[regulars[id].look - 1]).toBeDefined()
    }
    const others = evening.flatMap(townIn).filter(({ regular }) => !regular)
    expect(others.length).toBeGreaterThan(0)
    for (const { look } of others)
      expect(ids.map((id) => regulars[id].look)).not.toContain(look)
    const state = evening.find((each) => sitting(each).length > 0)!
    expect(stateOf(state, world)).toBe(state)
  })

  it("order what they always have, and say what only they say", () => {
    for (const { id, wants, said } of seen) {
      expect([...wants]).toEqual([regulars[id].drink])
      const { passes, orders } = REGULARS[id]
      expect(passes.some((line) => said.has(line))).toBe(true)
      expect(orders.some((line) => said.has(line))).toBe(true)
    }
  })

  it("come again on the next evening, with something else to say as they come in", () => {
    const { town } = last(evening).bar!
    const next = emptyEvening({ day: SATURDAY + 1 })
    const again = seenIn(
      playUntil(
        { ...next, bar: { ...next.bar!, town: { ...town!, people: [] } } },
        (state) => townIn(state).length === ids.length,
        rules,
      ),
    )
    for (const [i, { id, visits, said }] of again.entries()) {
      if (visits === 0) continue
      const linesOf = (lines: ReadonlySet<LineId>) =>
        REGULARS[id].passes.filter((line) => lines.has(line))
      expect(linesOf(said)).not.toEqual(linesOf(seen[i].said))
    }
    expect(again.some(({ visits }) => visits === 1)).toBe(true)
  })
})
