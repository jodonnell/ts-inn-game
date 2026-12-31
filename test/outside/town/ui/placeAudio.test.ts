import { beforeEach, describe, expect, it, vi } from "vitest"
import { createPlaceAudio } from "@/src/outside/town/ui/placeAudio"
import { Howl, resetHowler } from "../../../shared/ui/fakeHowler"

vi.mock("howler", () => import("../../../shared/ui/fakeHowler"))
beforeEach(() => resetHowler())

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
