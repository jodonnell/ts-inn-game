import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { stepFeud } from "@/src/sim/feud"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import {
  nextWords,
  QUARREL_IDS,
  WRITTEN,
  type QuarrelId,
} from "@/src/sim/stories/quarrels"
import type { DeedId } from "@/src/sim/stories/memory"
import { tick } from "@/src/sim/tick"
import { middleOf } from "@/src/sim/world"
import { DAY, HOUR } from "../saturday"
import { innAt } from "./playing"

const { hallway } = world.rooms
const middle = middleOf(hallway.floors[0])
const away = (tiles: number) => ({
  ...middle,
  x: middle.x + tiles * CONFIG.unitsPerTile,
})
const { meetsWithin } = CONFIG.handyman

/** Both at work in the hallway, him so many tiles away, after some quarrels on some day. */
const both = (
  tiles: number,
  random = 1,
  { told = [], did = [], on = 8 }: Told = {},
): GameState => {
  const inn = innAt(12 * HOUR)
  const shift = { from: 9 * DAY + 9 * HOUR, until: 9 * DAY + 17 * HOUR }
  const beats = did.length
    ? [{ beat: "sally-1", day: 5, did, over: true } as const]
    : []
  return {
    ...inn,
    maid: { ...inn.maid, day: 9, shift, here: { place: middle } },
    handyman: {
      ...{ hired: [3], random, day: 9, shift },
      here: { place: away(tiles) },
    },
    stories: { beats, ...(told.length && { quarrels: { told, on } }) },
  }
}
type Told = Readonly<{
  told?: readonly QuarrelId[]
  did?: readonly DeedId[]
  on?: number
}>
/** As they come near each other, on some try on which they have words. */
const met = (so: Told = {}): GameState => {
  for (let random = 0; random < 60_000; random += 1000) {
    const [before, now] = [
      both(meetsWithin + 1, random, so),
      both(meetsWithin - 1, random, so),
    ]
    const after = { ...now, ...stepFeud(world, before, now, CONFIG) }
    if (after.stories?.words || after.maid.here!.says) return after
  }
  throw new Error("They never had words")
}

describe("the quarrels that are written", () => {
  it("are told in full, by turns, while both stand still", () => {
    let state = met()
    const { quarrel } = state.stories!.words!
    expect(quarrel).toBe(QUARREL_IDS[0])
    expect(stateOf(state, world)).toBe(state)
    const said: string[] = []
    while (state.stories?.words) {
      const [hers, his] = [state.maid.here!, state.handyman!.here!]
      expect([hers.place, his.place]).toEqual([middle, away(meetsWithin - 1)])
      state = tick(world, state, {})
      for (const here of [state.maid.here!, state.handyman!.here!])
        if (here.says?.since === state.step) said.push(here.says.line)
      expect(stateOf(state, world)).toBe(state)
    }
    const lines = WRITTEN[quarrel].map(([, line]) => line)
    expect(said).toEqual(lines.slice(-said.length))
    expect(said.length).toBeGreaterThanOrEqual(lines.length - 1)
    expect(state.stories!.quarrels!.told).toEqual([quarrel])
  })

  it("come one a day at most, each once, and in order", () => {
    const first = QUARREL_IDS.slice(0, 1)
    expect(met({ told: first }).stories!.words!.quarrel).toBe(QUARREL_IDS[1])
    const again = met({ told: first, on: 9 })
    expect(again.stories!.words).toBeUndefined()
    expect(again.maid.here!.says).toBeDefined()
  })

  it("are over if one of the two is gone", () => {
    const state = met()
    const { here: _, shift: __, ...him } = state.handyman!
    void [_, __]
    const alone = tick(world, { ...state, handyman: him }, {})
    expect(alone.stories!.words).toBeUndefined()
  })

  it("speak of Joan only once she is gone, and are kind only in the end", () => {
    const told = QUARREL_IDS.filter(
      (id) => id !== "theWeb" && id !== "theCompliment",
    )
    expect(nextWords(both(1, 1, { told }), 9)).toBeUndefined()
    const gone = both(1, 1, { told, did: ["joanGone"] })
    expect(nextWords(gone, 9)).toBe("theWeb")
    const all = both(1, 1, { told })
    const end = { beat: "sally-5-stays", day: 9, did: [] } as const
    expect(
      nextWords({ ...all, stories: { ...all.stories!, beats: [end] } }, 9),
    ).toBe("theCompliment")
  })
})
