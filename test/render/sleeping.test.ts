import { describe, expect, it } from "vitest"
import { lyingAt, type Slumber } from "@/src/render/sleeping"
import { standing } from "@/src/render/stance"
import { asleepAt } from "@/src/sim/morningAfter"
import { CONFIG } from "@/src/sim/config"
import { bookedInn as inn } from "../bookedInn"

const all = asleepAt(inn, CONFIG).map((each, which) => ({ ...each, which }))
const AT_REST: Slumber = { breath: 0, stirs: [0, 0] }
const at = (up: number, slumber: Partial<Slumber> = {}) =>
  all.map((each) => lyingAt({ ...each, up }, { ...AT_REST, ...slumber }))

describe("a child who sleeps where they fell", () => {
  it("has their eyes shut, and lies, sits or stands as they do", () => {
    expect(all.length).toBeGreaterThan(0)
    at(0).forEach(({ stance, tip }, i) => {
      expect(stance.face.eyes).toBe(0)
      const isLying = !["sits", "slumps", "stands"].includes(all[i].sleeps)
      expect(Math.abs(tip) > 1, all[i].sleeps).toBe(isLying)
    })
  })

  it("swells with each breath", () => {
    const empty = at(0)
    at(0, { breath: 1 }).forEach(({ swells }, i) => {
      expect(empty[i].swells).toBe(0)
      expect(swells).toBeGreaterThan(0.05)
    })
  })

  it("opens one eye, raises their head and grins, and then opens the other", () => {
    const asleep = at(0)
    at(0, { stirs: [1, 0] }).forEach(({ stance, winks }, i) => {
      expect(stance.face.eyes).toBeGreaterThan(0.8)
      expect(winks).toBe(0)
      expect(stance.head).not.toEqual(asleep[i].stance.head)
      expect(stance.face.smile).toBeGreaterThan(asleep[i].stance.face.smile)
    })
    for (const { winks } of at(0, { stirs: [1, 1] }))
      expect(winks).toBeGreaterThan(0.8)
  })

  it("is on their feet once they are up", () => {
    for (const each of at(1, { breath: 1, stirs: [1, 1] })) {
      const { stance, lift, ahead, tip, swells } = each
      expect(stance).toEqual(standing())
      expect(
        [lift, ahead, tip, swells].every((each) => Math.abs(each) < 1e-9),
      ).toBe(true)
    }
  })
})
