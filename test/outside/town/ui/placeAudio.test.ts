import { beforeEach, describe, expect, it, vi } from "vitest"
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

describe("what stays where it is and is heard all the time", () => {
  const humAt = (what: "neon" | "pump", x: number) => ({ what, x, z: 0 })
  const loudOf = (name: string) =>
    Howl.played.find((each) => each.name === name)?.volume ?? 0

  it("is louder the nearer one is, and out of earshot not at all", () => {
    const audio = createPlaceAudio({ rain: 0 })
    const from = { x: 0, y: 0 }
    audio.stay([humAt("neon", 60)], from)
    expect(loudOf("neon")).toBe(0)
    audio.stay([humAt("neon", 12)], from)
    const far = loudOf("neon")
    audio.stay([humAt("neon", 3)], from)
    expect(far).toBeGreaterThan(0)
    expect(loudOf("neon")).toBeGreaterThan(far)
    // It goes on, and doesn't start anew.
    expect(Howl.started).toEqual(["neon"])
  })

  it("is over once it isn't there any more", () => {
    const audio = createPlaceAudio({ rain: 0 })
    audio.stay([humAt("pump", 3)], { x: 0, y: 0 })
    expect(Howl.of("pump").playing()).toBe(true)
    audio.stay([], { x: 0, y: 0 })
    expect(Howl.of("pump").playing()).toBe(false)
  })
})
