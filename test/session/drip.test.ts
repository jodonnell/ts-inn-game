import { expect, it, vi } from "vitest"
import { createEars, type Play } from "@/src/session/sounds"
import { CONFIG } from "@/src/sim/config"
import { DROP } from "@/src/sim/leaks"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { bucketAt, dripping, overFloor } from "../sim/leakyDay"

const spot = overFloor("hallway")
const ROUNDS = 4

/** How each drop is heard over a few of them, from beside the leak or elsewhere. */
const drips = (change: Partial<GameState> = {}, place = spot) => {
  const play = vi.fn<Play>()
  const hear = createEars({
    ...{ world, playerId: "ann", play, loop: () => {}, hush: () => {} },
  })
  const start = { ...dripping([spot.id], { places: [place] }), ...change }
  for (let i = 0; i <= ROUNDS * DROP.everySteps; i += 1)
    hear({ ...start, step: start.step + i })
  return play.mock.calls.flatMap(([sound, how]) =>
    sound === "drip" ? [how!] : [],
  )
}

it("is heard as each drop lands, near a leak and only once that drips", () => {
  expect(drips()).toHaveLength(ROUNDS)
  expect(drips({ leaks: { [spot.id]: -9999 } })).toEqual([])
  expect(drips({ leaks: {} })).toEqual([])
  const { x, y } = world.smokingSpot!
  expect(drips({}, { ...spot, x, y })).toEqual([])
})

it("sounds higher in a bucket, and the more so the fuller that is", () => {
  const { holds } = CONFIG.leaks
  const pitchWith = (water: number) =>
    drips({ buckets: { "bucket-1": bucketAt(spot, water) } })[0].pitch!
  const pitches = [drips()[0].pitch!, pitchWith(0), pitchWith(holds)]
  expect(pitches).toEqual(pitches.toSorted((one, other) => one - other))
  expect(new Set(pitches).size).toBe(3)
})
