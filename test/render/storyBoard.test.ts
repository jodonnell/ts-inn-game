import { expect, it } from "vitest"
import { STORY_BOARD, STORY_CARD } from "@/src/render/storyBoard"
import { CONFIG } from "@/src/sim/config"
import { pinnedIn } from "@/src/sim/stories/board"
import type { PastBeat } from "@/src/sim/stories/memory"
import { shownIn } from "../shared/render/looking"
import { builtInn, game } from "./shownInn"
import { still } from "./still"
import { quietInn as world } from "../quietInn"

it("has a board hang behind the desk with as much on it as stories have left", () => {
  const { scene, show } = builtInn()
  const { first, every } = CONFIG.stories.board.postcards
  const shownAt = (day: number) => {
    const did = ["told"] as const
    const beats: PastBeat[] = (
      ["affair-1", "affair-2", "affair-3", "affair-4-told"] as const
    ).map((beat) => ({ beat, day: 0, did, over: true }))
    const last = { beat: "affair-5-told", day: 0, did: [], over: true } as const
    const stories = { beats: [...beats, last] }
    const step = day * 24 * 60 * CONFIG.stepsPerSecond * 60
    const state = game({ ann: world.desk }, { stories, step })
    show(still(state), "ann")
    const names = shownIn(scene).filter((name) => name.startsWith(STORY_BOARD))
    return { names, pins: pinnedIn(state, CONFIG).length }
  }
  expect(shownAt(0)).toEqual({ names: [], pins: 0 })
  const { names, pins } = shownAt(first + every)
  expect(pins).toBeGreaterThan(0)
  // And the board itself
  expect(names).toHaveLength(pins + 1)
})

it("has the card of Lyle lie on the desk until somebody has answered it", () => {
  const { scene, show } = builtInn()
  const isShownAfter = (...did: PastBeat["did"]) => {
    const beats: PastBeat[] = [{ beat: "sally-2", day: 0, did }]
    const state = game({ ann: world.desk }, { stories: { beats } })
    show(still(state), "ann")
    return shownIn(scene).includes(STORY_CARD)
  }
  expect(isShownAfter()).toBe(true)
  expect(isShownAfter("lylePaid")).toBe(false)
})
