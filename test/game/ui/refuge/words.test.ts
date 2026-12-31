import { expect, it } from "vitest"
import { answerOf, lineOf, reportOf } from "@/src/game/ui/refuge/words"
import type { LootId } from "@/src/outside/town/sim/place"
import { PEOPLE, type RefugeState } from "@/src/game/sim/refuge/state"
import { talkOf } from "@/src/game/sim/refuge/talk"
import { REFUGE } from "@/src/outside/town/sim/map/refuge"
import {
  at,
  begin,
  homeWith,
  sleep,
  step,
  talkTo,
  wake,
} from "../../sim/refuge/evening"

const HAULS: readonly (readonly LootId[])[] = [
  [],
  ["medicine", "battery", "wood", "food", "food"],
  ["medicine", "medicine", "metal", "metal", "tins", "coffee"],
  ["tins", "tins", "tins", "wood", "littleFuel"],
]

/** Goes to everybody and says this one of all that can be said, over and over. */
const talksOf = (state: RefugeState, which: number, told: Set<string>) => {
  let now = state
  const ways = [
    ...PEOPLE.map((who) => (from: RefugeState) => talkTo(from, who)),
    ...[REFUGE.bed, REFUGE.fire, REFUGE.door, REFUGE.shelf].map(
      (place) => (from: RefugeState) => at(from, place),
    ),
  ]
  for (const way of ways) {
    now = way(now)
    for (let i = 0; i < 12; i += 1) {
      const talk = talkOf(now.refuge)
      if (!talk) break
      told.add(`line ${talk.line}`)
      for (const each of talk.choices) told.add(`answer ${talk.with} ${each}`)
      const free = talk.choices.filter(
        (each) => each !== "sleep" && each !== "go",
      )
      now = step(now, { choice: free[(which + i) % free.length] })
      if (now.refuge.shot) {
        const { shot: _, ...refuge } = now.refuge
        void _
        now = { ...now, refuge: { ...refuge, dosed: true } }
      }
    }
    const { talk: _, ...refuge } = now.refuge
    void _
    now = { ...now, refuge }
  }
  return now
}

it("has words for all that can be said, whatever one brings and answers", () => {
  const told = new Set<string>()
  for (let which = 0; which < 24; which += 1) {
    let now = talksOf(begin(which), which, told)
    for (let day = 0; day < 2; day += 1) {
      const haul = HAULS[(which + day) % HAULS.length]
      const how = which % 7 === 0 ? "fell" : "home"
      now = sleep(talksOf(homeWith(now, haul, how), which * 3 + day, told))
      for (const each of now.refuge.report) told.add(`report ${each}`)
      now = wake(now)
      if (now.refuge.phase === "leaving") now = talksOf(now, which, told)
    }
  }
  const wordless = [...told].filter((each) => {
    const [kind, one, choice] = each.split(" ")
    if (kind === "line") return !lineOf(one)
    if (kind === "report") return !reportOf(one)
    return !answerOf(one as Parameters<typeof answerOf>[0], choice)
  })
  expect(wordless).toEqual([])
  // Far more than a few of them were heard.
  expect(told.size).toBeGreaterThan(70)
})
