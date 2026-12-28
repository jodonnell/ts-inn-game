import { beforeEach, describe, expect, it, vi } from "vitest"
import { createPlaceAudio } from "@/src/outside/town/ui/placeAudio"
import { asked, STEPS_PER_MINUTE, strikesAbout } from "@/src/shared/sim/weather"
import { Howl, resetHowler } from "../../../shared/ui/fakeHowler"

vi.mock("howler", () => import("../../../shared/ui/fakeHowler"))
beforeEach(() => resetHowler())

const HERE = { x: 32_000, z: 0 }
const own = { x: HERE.x * 3200, y: 0 }

it("plays what is heard in the town, more softly further away", () => {
  const audio = createPlaceAudio()
  audio.hear({ what: "bark", ...HERE }, own)
  audio.hear({ what: "bark", ...HERE, x: HERE.x + 9 }, own)
  const [near, far] = Howl.played
  expect(near.name).toBe("bark")
  expect(far.volume).toBeLessThan(near.volume)
})

it("doesn't play what is too far away to be heard", () => {
  const audio = createPlaceAudio()
  audio.hear({ what: "ring", ...HERE, x: HERE.x + 60 }, own)
  expect(Howl.played).toEqual([])
})

describe("the weather", () => {
  const storm = asked(5, "thunderstorm", 600)
  const [strike] = strikesAbout(storm, 600)
  const minuteOf = (step: number) => step / STEPS_PER_MINUTE

  it("is heard only while it rains, and as loud as it rains hard", () => {
    const audio = createPlaceAudio()
    const loudIn = (what: "dry" | "rain" | "thunderstorm") => {
      audio.follow(asked(5, what, 0), 700)
      return Howl.of("patter")?.playing()
        ? Howl.played.find(({ name }) => name === "patter")!.volume
        : undefined
    }
    expect(loudIn("dry")).toBeUndefined()
    const rain = loudIn("rain")!
    expect(rain).toBeGreaterThan(0)
    expect(loudIn("thunderstorm")).toBeGreaterThan(rain)
    // It goes on, and doesn't start anew.
    expect(Howl.started).toEqual(["patter"])
    expect(loudIn("dry")).toBeUndefined()
  })

  it("has thunder, once for each strike", () => {
    const audio = createPlaceAudio()
    const heard = () =>
      Howl.started.filter((name) => /rumble|thunderclap/.test(name))
    const at = strike.step + strike.thunderAfter
    audio.follow(storm, minuteOf(at - 2))
    expect(heard()).toEqual([])
    audio.follow(storm, minuteOf(at + 1))
    audio.follow(storm, minuteOf(at + 2))
    expect(heard()).toHaveLength(1)
  })

  it("is quiet once nobody is out there any more", () => {
    const audio = createPlaceAudio()
    audio.follow(storm, 700)
    audio.dispose()
    expect(Howl.all.length).toBeGreaterThan(2)
    for (const { isUnloaded } of Howl.all) expect(isUnloaded).toBe(true)
  })
})

describe("what stays where it is and is heard all the time", () => {
  const humAt = (what: "neon" | "pump", x: number) => ({ what, x, z: 0 })
  const loudOf = (name: string) =>
    Howl.played.find((each) => each.name === name)?.volume ?? 0

  it("is louder the nearer one is, and out of earshot not at all", () => {
    const audio = createPlaceAudio()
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
    const audio = createPlaceAudio()
    audio.stay([humAt("pump", 3)], { x: 0, y: 0 })
    expect(Howl.of("pump").playing()).toBe(true)
    audio.stay([], { x: 0, y: 0 })
    expect(Howl.of("pump").playing()).toBe(false)
  })
})
