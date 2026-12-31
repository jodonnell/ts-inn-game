import { expect, it } from "vitest"
import { answerOf, lineOf, reportOf } from "@/src/game/ui/refuge/words"
import type { LootId } from "@/src/outside/town/sim/place"
import { PEOPLE } from "@/src/game/sim/refuge/state"
import { TRIPS } from "@/src/game/sim/refuge/wishes"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { talkOf } from "@/src/game/sim/refuge/talk"
import { REFUGE } from "@/src/outside/town/sim/map/refuge"
import { STATION } from "@/src/outside/town/sim/map/twisted"
import {
  at,
  begin,
  homeWith,
  ID,
  refugeOf,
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
const talksOf = (state: SpotterState, which: number, told: Set<string>) => {
  let now = state
  const ways = [
    ...PEOPLE.map((who) => (from: SpotterState) => talkTo(from, who)),
    ...[
      REFUGE.bed,
      REFUGE.fire,
      REFUGE.door,
      REFUGE.shelf,
      REFUGE.bench,
      STATION,
    ].map((place) => (from: SpotterState) => at(from, place)),
  ]
  for (const way of ways) {
    now = way(now)
    for (let i = 0; i < 12; i += 1) {
      const talk = talkOf(refugeOf(now))
      if (!talk) break
      told.add(`line ${talk.line}`)
      for (const each of talk.choices) told.add(`answer ${talk.with} ${each}`)
      const free = talk.choices.filter(
        (each) => !["sleep", "go", "fly"].includes(each),
      )
      now = step(now, { choice: free[(which + i) % free.length] })
      if (refugeOf(now).shot)
        now = {
          ...now,
          refuge: { ...now.refuge, dosed: true },
          own: { ...now.own, [ID]: { ate: false } },
        }
    }
    now = { ...now, own: { ...now.own, [ID]: { ate: refugeOf(now).ate } } }
  }
  return now
}

it("has words for all that can be said, whatever one brings and answers", () => {
  const told = new Set<string>()
  for (let which = 0; which < 24; which += 1) {
    let now = talksOf(begin(which), which, told)
    for (let day = 0; day < TRIPS; day += 1) {
      const haul = HAULS[(which + day) % HAULS.length]
      const how = which % 7 === 0 ? "fell" : "home"
      now = sleep(talksOf(homeWith(now, haul, how), which * 3 + day, told))
      for (const each of refugeOf(now).report) told.add(`report ${each}`)
      now = wake(now)
      if (now.refuge.phase === "over") break
      now = talksOf(now, which, told)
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
