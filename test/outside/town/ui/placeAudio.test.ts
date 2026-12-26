import { beforeEach, expect, it, vi } from "vitest"
import { createPlaceAudio } from "@/src/outside/town/ui/placeAudio"
import { Howl, resetHowler } from "../../../shared/ui/fakeHowler"

vi.mock("howler", () => import("../../../shared/ui/fakeHowler"))
beforeEach(() => resetHowler())

const HERE = { x: 32_000, z: 0 }
const own = { x: HERE.x * 3200, y: 0 }

it("plays what is heard in the town, more softly further away", () => {
  const audio = createPlaceAudio({ rain: 0 })
  audio.hear({ what: "bark", ...HERE }, own)
  audio.hear({ what: "bark", ...HERE, x: HERE.x + 9 }, own)
  const [near, far] = Howl.played
  expect(near.name).toBe("bark")
  expect(far.volume).toBeLessThan(near.volume)
})

it("doesn't play what is too far away to be heard", () => {
  const audio = createPlaceAudio({ rain: 0 })
  audio.hear({ what: "ring", ...HERE, x: HERE.x + 60 }, own)
  expect(Howl.played).toEqual([])
})

it("has rain only on nights with rain", () => {
  createPlaceAudio({ rain: 0 })
  expect(Howl.played).toEqual([])
  createPlaceAudio({ rain: 0.8 })
  expect(Howl.played.map(({ name }) => name)).toEqual(["patter"])
})

it("is quiet once it is over", () => {
  createPlaceAudio({ rain: 1 }).dispose()
  expect(Howl.all.length).toBeGreaterThan(2)
  for (const { isUnloaded } of Howl.all) expect(isUnloaded).toBe(true)
})
