import { afterAll, describe, expect, it } from "vitest"
import { Box3 } from "three"
import { TOPS } from "@/src/render/furniture"
import { createInnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/shared/render/space"
import { CONFIG } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import { roomAt } from "@/src/sim/world"
import { quietInn as world } from "../quietInn"
import { gameWith, IN_LOBBY, IN_ROOM_1 } from "../ui/inn"
import { isInSight, shownIn } from "../shared/render/looking"

const RUNG = 1000
/** The bell rings at one step, whatever the state has. */
const isRung = (last: GameState, state: GameState) =>
  last.step < RUNG && state.step >= RUNG
const inn = createInnScene(
  ...([world, CONFIG, {}, undefined, undefined, isRung] as const),
)
afterAll(() => inn.dispose())

const spot = world.rooms[roomAt(world, world.desk)].scenery.onTop.find(
  ({ kind }) => kind === "bell",
)!

/** Shows it so many seconds after it rings. */
const show = (seconds: number, isCalm = false, place = IN_LOBBY) => {
  const steps = seconds * CONFIG.stepsPerSecond
  const step = RUNG + Math.floor(steps)
  const current = gameWith({ ann: { place } }, { step, guests: [] })
  const frame = { previous: current, current, alpha: steps - Math.floor(steps) }
  inn.show(frame, "ann", isCalm)
  inn.scene.updateMatrixWorld(true)
}
const bell = () => inn.scene.getObjectByName("desk bell")!
const lookOf = () => [...bell().matrixWorld.elements]
const farFrom = (still: readonly number[]) =>
  Math.max(...lookOf().map((value, i) => Math.abs(value - still[i])))
/** Over the first second after it rings */
const soon = Array.from({ length: 20 }, (_, i) => i / 20)

describe("the bell of the desk", () => {
  it("stands on the desk, in sight", () => {
    show(-1)
    expect(shownIn(inn.scene)).toContain("desk bell")
    const box = new Box3().setFromObject(bell())
    const { x, z } = toSpace(spot)
    expect((box.min.x + box.max.x) / 2).toBeCloseTo(x, 2)
    expect((box.min.z + box.max.z) / 2).toBeCloseTo(z, 2)
    expect(box.min.y).toBeCloseTo(TOPS.desk, 2)
    // So large that nobody can miss it
    expect(box.max.x - box.min.x).toBeGreaterThan(0.27)
    expect(box.max.y - box.min.y).toBeGreaterThan(0.18)
    expect(box.max.y - box.min.y).toBeLessThan(0.25)
    expect(isInSight(inn.scene, { x, y: box.max.y + 0.01, z })).toBe(true)
  })

  it("shakes as it rings, less and less, and then stands as before", () => {
    show(-1)
    const still = lookOf()
    const shaken = soon.map((seconds) => {
      show(seconds)
      return farFrom(still)
    })
    const most = Math.max(...shaken)
    expect(most).toBeGreaterThan(0.05)
    expect(most).toBeLessThan(0.4)
    const [early, late] = [shaken.slice(0, 6), shaken.slice(6, 12)]
    expect(Math.max(...late)).toBeLessThan(Math.max(...early))
    show(2)
    expect(farFrom(still)).toBe(0)
  })

  it("stays as it is with reduced motion", () => {
    show(-1)
    const still = lookOf()
    for (const seconds of soon) {
      show(seconds, true)
      expect(farFrom(still)).toBe(0)
    }
  })

  it("is still for who comes into the lobby later", () => {
    show(-1)
    const still = lookOf()
    show(0, false, IN_ROOM_1)
    show(3)
    expect(farFrom(still)).toBe(0)
  })

  it("doesn't shake as a game is first shown", () => {
    const late = createInnScene(
      ...([world, CONFIG, {}, undefined, undefined, () => true] as const),
    )
    const current = gameWith({ ann: { place: IN_LOBBY } }, { step: 5 })
    late.show({ previous: current, current, alpha: 0.5 }, "ann")
    const { rotation } = late.scene.getObjectByName("desk bell")!
    expect([rotation.x, rotation.z]).toEqual([0, 0])
    late.dispose()
  })
})
