import { afterAll, describe, expect, it } from "vitest"
import type { Object3D } from "three"
import { DRIPS, dripsAt } from "@/src/render/dripping"
import { createInnScene } from "@/src/render/innScene"
import { CONFIG } from "@/src/sim/config"
import { quietInn as world } from "../quietInn"
import { gameWith, IN_LOBBY, IN_ROOM_1 } from "../ui/inn"
import { newShapesIn } from "./still"

const times = Array.from({ length: 200 }, (_, i) => i / 20)

describe("the drops off a wet coat", () => {
  it("hang there, fall down faster and faster, and are gone at the floor", () => {
    const heights = times.flatMap((seconds) =>
      dripsAt("gus", seconds).map(({ y }) => y),
    )
    expect(Math.min(...heights)).toBeGreaterThan(0)
    expect(Math.min(...heights)).toBeLessThan(0.15)
    expect(Math.max(...heights)).toBeLessThan(0.6)
  })

  it("come one now and then, and never many at once", () => {
    const counts = times.map((seconds) => dripsAt("gus", seconds).length)
    expect(Math.max(...counts)).toBeLessThanOrEqual(DRIPS.most)
    expect(Math.max(...counts)).toBeGreaterThan(0)
  })

  it("come at other times from somebody else, and the same to everyone", () => {
    const of = (id: string) => times.map((seconds) => dripsAt(id, seconds))
    expect(of("gus")).toEqual(of("gus"))
    expect(of("gus")).not.toEqual(of("eve"))
  })
})

const inn = createInnScene(world)
afterAll(() => inn.dispose())
const show = (
  seconds: number,
  { wet = true, isCalm = false, place = IN_LOBBY } = {},
) => {
  const steps = seconds * CONFIG.stepsPerSecond
  const step = 500 + Math.floor(steps)
  const game = gameWith({ ann: { place } }, { step })
  const [first] = game.guests
  const guests = [{ ...first, wet }]
  const current = { ...game, guests }
  const frame = { previous: current, current, alpha: steps - Math.floor(steps) }
  inn.show(frame, "ann", isCalm)
  inn.scene.updateMatrixWorld(true)
  return inn.scene.getObjectByName(first.id)!
}
const drops = () => {
  const found: Object3D[] = []
  inn.scene.traverseVisible((object) => {
    if (object.name === "drop off a coat") found.push(object)
  })
  return found
}
const soon = times.slice(0, 80)

describe("a guest who came in from the storm", () => {
  it("drips while they are wet, close around them", () => {
    let count = 0
    for (const seconds of soon) {
      const { position } = show(seconds)
      for (const drop of drops()) {
        const { x, z } = drop.position
        expect(Math.hypot(x - position.x, z - position.z)).toBeLessThan(0.4)
        count += 1
      }
    }
    expect(count).toBeGreaterThan(0)
  })

  it("doesn't once they are dry, with reduced motion, or out of sight", () => {
    for (const how of [
      { wet: false },
      { isCalm: true },
      { place: IN_ROOM_1 },
    ]) {
      for (const seconds of soon) {
        show(seconds, how)
        expect(drops()).toEqual([])
      }
    }
  })

  it("leaves nothing on the floor for it, and needs no shape made", () => {
    show(0)
    const newShapes = newShapesIn(inn.scene)
    for (const seconds of soon) show(seconds)
    expect(newShapes()).toEqual([])
  })
})
