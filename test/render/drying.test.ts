import { afterAll, describe, expect, it } from "vitest"
import type { Mesh, ShaderMaterial } from "three"
import { wetnessAt } from "@/src/render/drying"
import { firstWeather } from "@/src/shared/sim/weather"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { stormStrengthAt } from "@/src/sim/storm"
import { find, game, lobby, ownSceneOf } from "./shownInn"
import { still } from "./still"

const HOUR = 60
/** The step at an hour of the day that comes so many days after the first. */
const stepAt = (hour: number, day = 0) =>
  stepsIn((day * 24 + hour) * HOUR - CONFIG.startMinute, CONFIG)
const wetAt = (hour: number, day = 0) =>
  wetnessAt({}, stepAt(hour, day), CONFIG)

describe("how wet it is outside", () => {
  it("is all wet for as long as the storm goes on", () => {
    for (let hour = 6; hour < 28; hour += 1) {
      expect(stormStrengthAt(stepAt(hour), CONFIG)).toBeGreaterThan(0)
      expect(wetAt(hour)).toBe(1)
    }
  })

  it("dries through the first morning after it, from when players get up", () => {
    const wake = CONFIG.bedtime.wakeAt / HOUR
    expect(wetAt(wake, 1)).toBeGreaterThan(0.7)
    expect(wetAt(wake, 1)).toBeLessThan(1)
    const hours = [6, 7, 8, 9, 10, 11].map((hour) => wetAt(hour, 1))
    expect(hours).toEqual(hours.toSorted((a, b) => b - a))
    expect(hours[2]).toBeGreaterThan(0.3)
    expect(wetAt(12, 1)).toBe(0)
  })

  it("is dry from the start in a game with weather of its own, which has no such storm", () => {
    const weather = firstWeather(1, 0, [])
    for (const day of [0, 1])
      expect(wetnessAt({ weather }, stepAt(9, day), CONFIG)).toBe(0)
  })

  it("stays dry after that", () => {
    for (const day of [2, 3, 10]) expect(wetAt(6, day)).toBe(0)
  })
})

describe("the windows", () => {
  const inn = ownSceneOf(game({ ann: lobby }))
  afterAll(() => inn.dispose())
  const { uniforms } = (find(inn.scene, "panes") as Mesh)
    .material as ShaderMaterial
  const show = (hour: number, isCalm = false) => {
    const step = stepAt(hour, 1)
    inn.show(still(game({ ann: lobby }, { step })), "ann", isCalm)
    return { wet: uniforms.uWet.value, eaves: uniforms.uEaves.value }
  }

  it("are wet, and the eaves over them drip, until they are dry", () => {
    const early = show(7)
    expect(early.wet).toBeCloseTo(wetAt(7, 1))
    expect(early.eaves).toBe(early.wet)
    expect(show(12)).toEqual({ wet: 0, eaves: 0 })
  })

  it("only stay wet with reduced motion, with no drops in the air", () => {
    expect(show(7, true)).toEqual({ wet: wetAt(7, 1), eaves: 0 })
  })
})
