import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Town } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { howManyCome } from "@/src/sim/townspeople"
import { BEHIND } from "./barNight"
import {
  emptyEvening,
  last,
  playUntil,
  SATURDAY,
  townIn,
  townRules,
  waitingFromTown,
} from "./townNight"

/* How many people from the town come, by what they say of the bar, the day and who is there. */

const { come } = CONFIG.bar.town
const best = come.byWord.length - 1
const WEDNESDAY = 5
const two = { ann: BEHIND, bob: BEHIND }
const comeOn = (
  word: number,
  { day = WEDNESDAY, players = two }: Parameters<typeof emptyEvening>[0] = {},
) => howManyCome(emptyEvening({ day, players }), word, day, CONFIG)

describe("how many come from the town", () => {
  it("is more the further word has got round, up to a point", () => {
    const all = come.byWord.map((_, word) => comeOn(word))
    expect(all.toSorted((a, b) => a - b)).toEqual(all)
    expect(all[0]).toBeGreaterThan(0)
    expect(all[best]).toBeGreaterThan(all[0])
    const onSaturday = comeOn(best, { day: SATURDAY })
    expect(onSaturday).toBeLessThanOrEqual(come.most)
  })

  it("is more at the weekend, and less for one who is alone", () => {
    expect(comeOn(2, { day: SATURDAY })).toBeGreaterThan(comeOn(2))
    expect(comeOn(2, { players: { ann: BEHIND } })).toBeLessThan(comeOn(2))
    const { players } = emptyEvening({ players: two })
    const gone = players.map((each, i) => (i ? { ...each, away: true } : each))
    const state = { ...emptyEvening({ day: WEDNESDAY }), players: gone }
    expect(howManyCome(state as GameState, 2, WEDNESDAY, CONFIG)).toBe(
      comeOn(2, { players: { ann: BEHIND } }),
    )
  })

  it("is what comes on an evening, and no more", () => {
    const start = emptyEvening()
    const states = playUntil(start, () => false, townRules({}))
    const ids = new Set(states.flatMap(townIn).map(({ id }) => id))
    expect(ids.size).toBe(
      howManyCome(start, come.begins, SATURDAY, townRules({})),
    )
  })
})

describe("the word that gets round", () => {
  const rules = townRules({})
  /** The next evening, after one on which so many were pleased, or waited in vain. */
  const wordAfter = (tally: Partial<Town>) => {
    const start = emptyEvening({ day: SATURDAY + 1 })
    const town: Town = {
      ...{ random: 1, day: SATURDAY, came: 4, next: 0, people: [] },
      ...{ word: 2, ...tally },
    }
    const next = tick(
      world,
      { ...start, bar: { ...start.bar!, town } },
      {},
      rules,
    )
    expect(stateOf(next, world)).toBe(next)
    return next.bar!.town!.word
  }

  it("is better after an evening on which people were served", () => {
    expect(wordAfter({ pleased: 3 })).toBe(3)
    expect(wordAfter({ pleased: 3, vain: 1 })).toBe(3)
    expect(wordAfter({ pleased: 3, word: best })).toBe(best)
  })

  it("is worse after one on which they waited in vain, and the same after neither", () => {
    expect(wordAfter({ vain: 2 })).toBe(1)
    expect(wordAfter({ vain: 2, pleased: 1 })).toBe(1)
    expect(wordAfter({ vain: 2, word: 0 })).toBe(0)
    expect(wordAfter({})).toBe(2)
  })

  it("goes by who has a drink before they leave, and who waits for nothing", () => {
    const talliedOf = (bar: object) => {
      const start = waitingFromTown({ bar: { day: 1, most: 1, ...bar } })
      const { pleased = 0, vain = 0 } = tick(world, start, {}, rules).bar!.town!
      return { pleased, vain }
    }
    expect(talliedOf({ had: 1 })).toEqual({ pleased: 1, vain: 0 })
    expect(talliedOf({ wants: "beer", since: 0 })).toEqual({
      ...{ pleased: 0, vain: 1 },
    })
    const evening = playUntil(emptyEvening(), () => false, rules)
    const { pleased, vain, came } = last(evening).bar!.town!
    expect(pleased).toBeUndefined()
    expect(vain).toBeGreaterThan(0)
    expect(vain).toBeLessThanOrEqual(came)
  })
})
