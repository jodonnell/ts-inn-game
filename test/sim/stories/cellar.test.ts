import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { STORY_BEATS } from "@/src/sim/stories/list"
import { tick } from "@/src/sim/tick"
import { roomAt, type Place } from "@/src/sim/world"
import { DAY, HOUR, minutesOf } from "../saturday"
import { begun } from "./playing"

/*
 * The stories beside the cellar: nobody of any story goes down there.
 */

const CELLAR = world.cellar!
const [door] = world.rooms[CELLAR].doors
const isDown = (place: Place) => roomAt(world, place) === CELLAR

describe("the people of the stories", () => {
  it.each(STORY_BEATS.map(({ id, story }) => [id, story] as const))(
    "don't go down there, though its door is open: %s",
    (beat, story) => {
      const before = STORY_BEATS.filter((each) => each.story === story)
      const past = before
        .slice(
          0,
          before.findIndex(({ id }) => id === beat),
        )
        .map(({ id }) => [id] as const)
      const start = begun(beat, { past })
      let state: GameState = {
        ...start,
        doors: { ...start.doors, [door.id]: true },
      }
      const until = minutesOf(state) + 3 * HOUR
      expect(until).toBeGreaterThan(CONFIG.cellar.opensOn * DAY)
      while (minutesOf(state) < until) {
        state = tick(world, state, {})
        const { guests, handyman, maid } = state
        const all = [...guests, handyman?.here, maid.here]
        for (const who of all) expect(who && isDown(who.place)).not.toBe(true)
      }
      expect(state.doors[door.id]).toBe(true)
      // Not all days that are made up here for what came before can be so.
      const isSaved = (each: GameState) => stateOf(each, world) !== null
      expect(isSaved(state)).toBe(isSaved(start))
    },
  )
})
