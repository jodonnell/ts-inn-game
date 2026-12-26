import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { startGeyser } from "@/src/sim/geyser"
import { cutPower } from "@/src/sim/power"
import { innWorld as world } from "@/src/sim/rooms"
import { beginSmoke } from "@/src/sim/smoke"
import type { GameState, Townsperson } from "@/src/sim/state"
import { startStormIn } from "@/src/sim/stormIn"
import { tick } from "@/src/sim/tick"
import { isInStreet } from "@/src/sim/world"
import { opens } from "./barNight"
import { HOUR } from "./saturday"
import {
  emptyEvening,
  last,
  minuteOf,
  only,
  playUntil,
  sitting,
  townIn,
  townRules,
} from "./townNight"

/* What people from the town do as something goes wrong in the inn on their evening out. */

const many = townRules({ come: only(8) })
const start = emptyEvening()
const cut = (state: GameState) => cutPower(state, true)
const reek = (state: GameState): GameState => ({
  ...state,
  fumes: { room: world.bar!, left: CONFIG.skunk.fumesSteps },
})
const smoke = (state: GameState) => beginSmoke(world, state, CONFIG)
const thick = (state: GameState): GameState => ({
  ...state,
  smoke: { since: state.step, thick: CONFIG.smoke.most, work: 0 },
})
const flood = (state: GameState) => startGeyser(world, state, CONFIG)
const storm = (state: GameState) => startStormIn(world, state, CONFIG)

/** One sits there, with a drink that lasts for a while yet, and another is on the way. */
const evening = last(
  playUntil(
    start,
    (state) =>
      sitting(state).length > 0 &&
      townIn(state).some(
        ({ does, place }) => does === "comes" && !isInStreet(world, place),
      ),
    many,
  ),
)
const drinking = (visit: Partial<Townsperson["bar"]>): GameState => {
  const town = evening.bar!.town!
  const people = town.people.map((who) =>
    who.does === "sits"
      ? { ...who, bar: { day: who.bar.day, most: 3, ...visit } }
      : who,
  )
  return { ...evening, bar: { ...evening.bar!, town: { ...town, people } } }
}
const next = (state: GameState) => tick(world, state, {}, many)
const doing = (state: GameState, id: string) =>
  townIn(state).find((each) => each.id === id)?.does
const [{ id: sits }] = sitting(evening)
const { id: comes } = townIn(evening).find(({ does }) => does === "comes")!

describe("people from the town", () => {
  it.each([
    ["a power cut", cut],
    ["smoke in the lobby", smoke],
    ["a skunk's smell in the bar", reek],
    ["a flood", flood],
    ["a storm", storm],
  ])(
    "don't come out for a drink in %s, and turn round on the way",
    (_, begins) => {
      const until = (state: GameState) => minuteOf(state) >= opens + HOUR / 2
      const states = playUntil(begins(start), until, many)
      expect(states.flatMap(townIn)).toEqual([])
      const after = next(begins(drinking({ had: 1, until: 9 ** 5 })))
      expect(doing(after, comes)).toBe("leaves")
      expect(stateOf(after, world)).toBe(after)
    },
  )

  it.each([
    ["thick smoke", thick, "rises"],
    ["a skunk's smell", reek, "rises"],
    ["a flood", flood, "rises"],
    ["a power cut", cut, "sits"],
    ["a storm", storm, "sits"],
  ])("who sit there with a drink as there is %s", (_, begins, does) => {
    const after = next(begins(drinking({ had: 1, until: 9 ** 5 })))
    expect(doing(after, sits)).toBe(does)
  })

  it("order nothing more in the dark, but do in a storm", () => {
    const empty = drinking({ had: 1 })
    expect(doing(next(cut(empty)), sits)).toBe("rises")
    expect(doing(next(storm(empty)), sits)).toBe("sits")
  })
})
