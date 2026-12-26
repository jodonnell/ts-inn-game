import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { isHiredOn } from "@/src/sim/hiring"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { pinnedIn } from "@/src/sim/stories/board"
import { STORY_BEATS } from "@/src/sim/stories/list"
import type { StoryStep } from "@/src/sim/stories/story"
import { roomAt } from "@/src/sim/world"
import { at, DAY, HOUR } from "../saturday"
import { answered, beatIn, playedFor, playedUntil } from "./playing"
import {
  nextDay,
  staffTalkedTo,
  staffBegun,
  TODAY,
  withStaff,
} from "./staffPlaying"

const until3 = [
  ["sally-1", "joanStays"],
  ["sally-2", "lylePaid"],
  ["sally-3", "casserolePut"],
] as const satisfies readonly StoryStep[]
const street = roomAt(world, world.smokingSpot!)
const inStreet = ({ here }: { here?: { place: { x: number; y: number } } }) =>
  here !== undefined && roomAt(world, here.place) === street
const begins = (id: string, state: GameState, day = TODAY) => {
  const beat = STORY_BEATS.find((each) => each.id === id)!
  const inn = { ...{ world, state, day }, config: CONFIG }
  return beat.only!(inn) && (beat.begins ? beat.begins(inn) : undefined)
}

describe("the end in which Lyle stays", () => {
  const past = [...until3, ["sally-4", "raised"]] as const
  const spot = world.smokingSpot!
  const start = staffBegun("sally-5-stays", { past, sally: spot, lyle: spot })
  const { maid } = start
  /** She has just lit one. */
  const lit = {
    ...start,
    maid: { ...maid, here: { place: spot, smokes: "onWay" as const } },
  }
  const without = {
    ...lit,
    stories: {
      ...lit.stories!,
      beats: lit.stories!.beats.filter(({ beat }) => beat !== "sally-5-stays"),
    },
  }
  const lasts = (state: GameState) => {
    const smoking = playedFor(state, 0.1).maid.here!.smokes
    return (smoking as number) - timeOf(state, CONFIG)
  }

  it("is over the next day, and has her take longer breaks for good", () => {
    const over = nextDay(start, 13 * HOUR)
    expect(beatIn(over, "sally-5-stays")!.over).toBe(true)
    expect(lasts(lit)).toBeGreaterThan(1.3 * lasts(without))
  })

  it("has him keep her company for as long as she smokes", () => {
    // There is a board for him to see to in the hallway.
    const isGone = ({ handyman }: GameState) => !inStreet(handyman!)
    const minutes = lasts(lit)
    expect(isGone(playedUntil(without, isGone, minutes))).toBe(true)
    const together = playedFor(lit, minutes - 1)
    expect(isGone(together)).toBe(false)
    expect(isGone(playedUntil(together, isGone, 60))).toBe(true)
  })
})

describe("the end in which he leaves", () => {
  const past = [...until3, ["sally-4", "leaves"]] as const
  const letGo = (state: GameState, since = TODAY - 1): GameState => ({
    ...state,
    handyman: { ...state.handyman!, hired: [3, since] },
  })
  const start = letGo(
    staffBegun("sally-5-leaves", { past, lyle: world.wayOut }),
  )
  const saysIt = ({ maid }: GameState) =>
    maid.here?.says?.line === "sallyMindStep"
  const isOff = ({ handyman }: GameState) => !handyman!.here

  it("comes once he isn't hired any more, whoever ended it", () => {
    const now = letGo(withStaff(9 * HOUR, { past }))
    expect(begins("sally-5-leaves", now)).toBeLessThanOrEqual(TODAY)
    const inShop = letGo(withStaff(9 * HOUR, { past: until3 }))
    expect(begins("sally-5-leaves", inShop)).toBeLessThanOrEqual(TODAY)
    // But not while he works there, nor before she has cooked for him
    expect(begins("sally-5-leaves", withStaff(9 * HOUR, { past }))).toBe(false)
    const early = letGo(withStaff(9 * HOUR, { past: until3.slice(0, 2) }))
    expect(begins("sally-5-leaves", early)).toBeNull()
  })

  it("has him come by for his tools, and her call him what she calls all others", () => {
    expect(isHiredOn(start, TODAY)).toBe(false)
    const met = playedUntil(start, saysIt)
    expect(inStreet(met.maid)).toBe(true)
    expect(inStreet(met.handyman!)).toBe(true)
    expect(stateOf(met, world)).toBe(met)
    const off = playedUntil(met, isOff)
    expect(off.stories!.beats.at(-1)!.did).toEqual([
      ...["toolsFetched", "goodbye"],
    ])
  })

  it("has him go all the same if she isn't there", () => {
    const { here: _, shift: __, ...maid } = start.maid
    void [_, __]
    const off = playedUntil({ ...start, maid }, isOff)
    expect(off.maid.here).toBeUndefined()
  })

  it("leaves his comb, which hangs on the board from then on", () => {
    const morning = nextDay(start, 9 * HOUR)
    const kinds = (state: GameState) =>
      pinnedIn(state, CONFIG).map(({ kind }) => kind)
    expect(kinds(start)).toEqual([])
    expect(morning.stories!.tells).toEqual({ sally: "sallyHasComb" })
    const here = { place: world.desk }
    const there = { ...morning, maid: { ...morning.maid, here } }
    const told = answered(staffTalkedTo(there, "sally"), "onTheBoard")
    expect(told.stories).not.toHaveProperty("tells")
    const over = nextDay(told, 13 * HOUR)
    expect(beatIn(over, "sally-5-leaves")!.over).toBe(true)
    expect(kinds(over)).toEqual(["comb"])
    // Also if nobody asks her
    expect(kinds(nextDay(start, 13 * HOUR))).toEqual(["comb"])
    expect(kinds(at(over, 90 * DAY))).toEqual(["comb"])
  })

  it("has no offer come for him any more, should he be hired again", () => {
    const back = withStaff(9 * HOUR, {
      past: [...until3, ["sally-5-leaves"]],
    })
    expect(begins("sally-4", back)).toBe(false)
  })
})
