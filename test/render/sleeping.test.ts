import { describe, expect, it } from "vitest"
import { lyingAt } from "@/src/render/sleeping"
import { standing } from "@/src/render/stance"
import { asleepAt } from "@/src/sim/morningAfter"
import { CONFIG } from "@/src/sim/config"
import { bookedInn as inn } from "../bookedInn"

const all = asleepAt(inn, CONFIG).map((each, which) => ({ ...each, which }))
const at = (up: number, seconds: number | null = 0) =>
  all.map((each) => lyingAt({ ...each, up }, seconds))

describe("a child who sleeps where they fell", () => {
  it("has their eyes shut, and lies, sits or stands as they do", () => {
    expect(all.length).toBeGreaterThan(0)
    at(0).forEach(({ stance, tip }, i) => {
      expect(stance.face.eyes).toBe(0)
      const isLying = !["sits", "slumps", "stands"].includes(all[i].sleeps)
      expect(Math.abs(tip) > 1, all[i].sleeps).toBe(isLying)
    })
  })

  it("breathes, but not with reduced motion", () => {
    const [calm, still] = [at(0, 1), at(0, null)]
    at(0, 2).forEach((later, i) => expect(later).not.toEqual(calm[i]))
    expect(at(0, null)).toEqual(still)
  })

  it("is on their feet once they are up", () => {
    for (const { stance, lift, ahead, tip } of at(1)) {
      expect(stance).toEqual(standing())
      expect([lift, ahead, tip].every((each) => Math.abs(each) < 1e-9)).toBe(
        true,
      )
    }
  })
})
