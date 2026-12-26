import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { hirePayOn, hirePayUntil, isHiredOn } from "@/src/sim/hiring"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { waresFor } from "@/src/sim/shop"
import type { StoryStep } from "@/src/sim/stories/story"
import { HOUR } from "../saturday"
import { answered, beatIn, playedFor } from "./playing"
import { nextDay, staffBegun, staffTalkedTo, TODAY } from "./staffPlaying"

const { perDay } = CONFIG.handyman
const { raise } = CONFIG.stories.sally
const pastWith = (...grandmother: ("lylePaid" | "sallyTold")[]) =>
  [
    ["sally-1", "joanStays"],
    ["sally-2", ...grandmother],
    ["sally-3", "casserolePut"],
  ] as const satisfies readonly StoryStep[]
const start = staffBegun("sally-4", { past: pastWith("lylePaid") })
/** Somebody has phoned, and there was nobody to hear it. */
const unheard = (state: GameState): GameState => {
  const { calls: _, ...stories } = state.stories!
  void _
  return playedFor({ ...state, stories }, 1)
}
const asks = unheard(start)
const didIn = (state: GameState) => beatIn(state, "sally-4")!.did
const isHiredLater = (state: GameState) => isHiredOn(state, TODAY + 2)

describe("the offer for Lyle", () => {
  it("comes by phone: from a man with a van, or from Gordon Pell if there still is one", () => {
    expect(start.stories!.calls).toMatchObject([{ line: "vanManOffers" }])
    const affair = (last: "affair-5-told" | "affair-5-secret") =>
      staffBegun("sally-4", {
        past: [["affair-1"], [last], ...pastWith("lylePaid")],
      }).stories!.calls
    expect(affair("affair-5-secret")).toMatchObject([{ line: "pellOffers" }])
    expect(affair("affair-5-told")).toMatchObject([{ line: "vanManOffers" }])
  })

  it("is told by him too, whether anybody took the call or not", () => {
    expect(start.stories!.tells).toBeUndefined()
    expect(asks.stories!.tells!.lyle).toBe("lyleHasOffer")
  })

  it("can be met, for more a day from then on", () => {
    const paid = answered(staffTalkedTo(asks, "lyle"), "payMore")
    expect(didIn(paid)).toEqual(["raised"])
    const before = hirePayUntil(asks, TODAY - 1, CONFIG)
    expect(hirePayOn(paid, TODAY, CONFIG)).toBe(perDay + raise)
    expect(hirePayOn(paid, TODAY - 1, CONFIG)).toBe(perDay)
    expect(hirePayUntil(paid, TODAY + 1, CONFIG)).toBe(
      before + 2 * (perDay + raise),
    )
    expect(stateOf(paid, world)).toBe(paid)
    const over = nextDay(paid, 13 * HOUR)
    expect(beatIn(over, "sally-4")!.over).toBe(true)
    expect(isHiredLater(over)).toBe(true)
  })

  it("can be taken, and then it was his last day", () => {
    const gone = answered(staffTalkedTo(asks, "lyle"), "letHimGo")
    expect(didIn(gone)).toEqual(["leaves"])
    expect(isHiredOn(gone, TODAY)).toBe(true)
    expect(isHiredOn(gone, TODAY + 1)).toBe(false)
    expect(stateOf(gone, world)).toBe(gone)
    expect(isHiredLater(nextDay(gone, 13 * HOUR))).toBe(false)
  })

  it("is taken if nobody says anything to it", () => {
    const over = nextDay(asks, 13 * HOUR)
    expect(beatIn(over, "sally-4")).toMatchObject({
      ...{ did: ["leaves"], over: true },
    })
    expect(isHiredLater(over)).toBe(false)
    expect(over.stories).not.toHaveProperty("tells")
  })

  it("has Sally speak to him if she was told of his grandmother", () => {
    const past = pastWith("lylePaid", "sallyTold")
    const told = unheard(staffBegun("sally-4", { past }))
    const hers = answered(staffTalkedTo(told, "lyle"), "askSally")
    expect(hers.stories!.tells).toEqual({ sally: "sallyHearsKindly" })
    const spoke = answered(staffTalkedTo(hers, "sally"), "talkToHim")
    expect(didIn(spoke)).toEqual(["sallySpoke"])
    expect(hirePayOn(spoke, TODAY, CONFIG)).toBe(perDay)
    expect(isHiredLater(nextDay(spoke, 13 * HOUR))).toBe(true)
  })

  it("has her not care if she wasn't, and is up to players again", () => {
    const hers = answered(staffTalkedTo(asks, "lyle"), "askSally")
    expect(hers.stories!.tells).toEqual({ sally: "sallyHearsCoolly" })
    const back = answered(staffTalkedTo(hers, "sally"), "talkToHim")
    expect(didIn(back)).toEqual([])
    expect(back.stories!.tells).toEqual({ lyle: "lyleStillHasOffer" })
    const paid = answered(staffTalkedTo(back, "lyle"), "payMore")
    expect(didIn(paid)).toEqual(["raised"])
  })

  it("stays let go if he was in the shop, meanwhile", () => {
    const hired = [...asks.handyman!.hired, TODAY + 1]
    const let_ = { ...asks, handyman: { ...asks.handyman!, hired } }
    expect(isHiredLater(nextDay(let_, 13 * HOUR))).toBe(false)
  })
})

it("has the shop say what he costs by now", () => {
  const { handyman } = start
  const raised = { ...start, handyman: { ...handyman!, raised: TODAY } }
  const him = waresFor(
    world,
    raised,
    { ...raised.players[0], inBed: TODAY },
    CONFIG,
  ).find(({ kind }) => kind === "hire")
  expect(him).toMatchObject({ perDay: perDay + raise })
})
