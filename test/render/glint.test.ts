import { afterAll, describe, expect, it } from "vitest"
import type { Mesh } from "three"
import { GLINT } from "@/src/render/glint"
import { createInnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/shared/render/space"
import { CONFIG } from "@/src/sim/config"
import { quietInn as world } from "../quietInn"
import { gameWith, IN_LOBBY, IN_ROOM_1 } from "../ui/inn"
import { isInSight } from "../shared/render/looking"
import { newShapesIn } from "./still"

const MADE = 1000
const [bed] = world.rooms["room-1"].fixtures.filter(
  ({ type }) => type === "bed",
)
const inn = createInnScene(world)
afterAll(() => inn.dispose())

/** Shows a bed that is made at a step, so many seconds after that. */
const show = (seconds: number, isCalm = false, place = IN_ROOM_1) => {
  const steps = seconds * CONFIG.stepsPerSecond
  const step = MADE + Math.floor(steps)
  const game = gameWith({ ann: { place } }, { step, guests: [] })
  const fixtures = {
    ...game.fixtures,
    [bed.id]: { done: step >= MADE, work: 0 },
  }
  const current = { ...game, fixtures }
  const frame = { previous: current, current, alpha: steps - Math.floor(steps) }
  inn.show(frame, "ann", isCalm)
  inn.scene.updateMatrixWorld(true)
}
const glints = () => {
  const found: Mesh[] = []
  inn.scene.traverseVisible((object) => {
    if (object.name === "glint") found.push(object as Mesh)
  })
  return found
}
/** Has the bed made, with somebody there to see it. */
const make = (isCalm = false) => {
  show(-1, isCalm)
  show(0, isCalm)
}
const times = Array.from({ length: 20 }, (_, i) => (i * GLINT.seconds) / 20)

describe("the glint on a bed that has just been made", () => {
  it("is there for a moment, and then gone", () => {
    show(-1)
    expect(glints()).toEqual([])
    make()
    const counts = times.map((seconds) => {
      show(seconds)
      return glints().length
    })
    expect(Math.max(...counts)).toBeGreaterThan(0)
    show(GLINT.seconds)
    expect(glints()).toEqual([])
  })

  it("is over that bed, in sight", () => {
    make()
    const from = toSpace(bed)
    const to = toSpace({ x: bed.x + bed.width, y: bed.y + bed.height })
    for (const seconds of times) {
      show(seconds)
      for (const { position } of glints()) {
        expect(position.x).toBeGreaterThan(from.x)
        expect(position.x).toBeLessThan(to.x)
        expect(position.z).toBeGreaterThan(from.z)
        expect(position.z).toBeLessThan(to.z)
        expect(isInSight(inn.scene, position)).toBe(true)
      }
    }
  })

  it("comes and goes smoothly", () => {
    make()
    const sizes = times.map((seconds) => {
      show(seconds)
      return Math.max(0, ...glints().map(({ scale }) => scale.x))
    })
    expect(sizes[0]).toBeLessThan(0.3)
    expect(Math.max(...sizes)).toBeGreaterThan(0.7)
    expect(sizes.at(-1)).toBeLessThan(0.3)
  })

  it("neither grows nor turns with reduced motion", () => {
    make(true)
    const looks = times.slice(1).map((seconds) => {
      show(seconds, true)
      return glints().map(({ scale, quaternion }) => [
        scale.x,
        ...quaternion.toArray(),
      ])
    })
    expect(looks[0].length).toBeGreaterThan(0)
    for (const look of looks) expect(look).toEqual(looks[0])
  })

  it("isn't on beds that are made as a game is first shown, or that nobody saw", () => {
    const late = createInnScene(world)
    const game = gameWith(
      { ann: { place: IN_ROOM_1 } },
      { step: 5, guests: [] },
    )
    const fixtures = { ...game.fixtures, [bed.id]: { done: true, work: 0 } }
    const current = { ...game, fixtures }
    late.show({ previous: current, current, alpha: 0.5 }, "ann")
    let count = 0
    late.scene.traverseVisible(({ name }) => {
      if (name === "glint") count += 1
    })
    expect(count).toBe(0)
    late.dispose()
    show(-1, false, IN_LOBBY)
    show(0.2, false, IN_LOBBY)
    expect(glints()).toEqual([])
  })

  it("needs no shape made for it", () => {
    show(-1)
    const newShapes = newShapesIn(inn.scene)
    show(0)
    show(0.3)
    expect(newShapes()).toEqual([])
  })
})
