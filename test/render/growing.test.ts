import { PointLight, type Object3D } from "three"
import { describe, expect, it } from "vitest"
import { createInnScene } from "@/src/render/innScene"
import { innWorld } from "@/src/sim/rooms"
import { tallInn } from "../sim/tallInn"

/*
 * The inn as it is drawn when it grows in the middle of a game: see wings.ts in src/sim.
 */

/** Shaders are made for so many. */
const lampsIn = (scene: Object3D) => {
  let count = 0
  scene.traverse((object) => {
    if (object instanceof PointLight) count += 1
  })
  return count
}

describe("the lamps of the inn", () => {
  it("are from the start as many as it needs with all its wings", () => {
    const [before, after] = [innWorld, tallInn].map((world) =>
      lampsIn(createInnScene(world).scene),
    )
    expect(before).toBeGreaterThanOrEqual(after)
  })
})
