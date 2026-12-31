import { Mesh, MeshBasicMaterial, MeshLambertMaterial } from "three"
import { afterAll, expect, it } from "vitest"
import { createSpotterExtra } from "@/src/game/render/spotter/extra"
import { DRONE } from "@/src/game/sim/spotter/drone"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { beginOut } from "../sim/spotter/out"

/* The light that the drone throws on the ground, which is all that the walker has to follow it by. */

const material = new MeshLambertMaterial()
const extra = createSpotterExtra("p1")(material)
afterAll(() => {
  extra.dispose()
  material.dispose()
})
const begun = beginOut()
// Its clues are painted by the page.
const out = { ...begun, hunt: { ...begun.hunt, lock: null } }
/** What of it the walker sees with the drone so high. */
const lightAt = (up: number, down?: number) => {
  const drone = { ...out.hunt.drone, up, ...(down && { down }) }
  // Long enough for it to have got there
  const state: SpotterState = { ...out, hunt: { ...out.hunt, drone } }
  extra.show(state, 10, () => true)
  const light = extra.group.getObjectByName("drone light") as Mesh
  const { opacity } = light.material as MeshBasicMaterial
  return { wide: light.scale.x, bright: opacity }
}
const heights = [0, 0.25, 0.5, 0.7, 1].map((share) => share * DRONE.top)

it("is the wider and weaker the higher the drone is", () => {
  const all = heights.map((up) => lightAt(up))
  const wides = all.map(({ wide }) => wide)
  const brights = all.map(({ bright }) => bright)
  expect(wides).toEqual(wides.toSorted((one, other) => one - other))
  expect(brights).toEqual(brights.toSorted((one, other) => other - one))
  expect(wides[0]).toBeLessThan(wides.at(-1)!)
})

it("can be found on the ground from any height", () => {
  for (const up of heights) {
    const { wide, bright } = lightAt(up)
    expect(bright).toBeGreaterThan(0.2)
    // The walker sees some 15 tiles across, and has to tell where its middle is.
    expect(wide).toBeLessThan(6)
  }
})

it("is out while the drone lies there", () => {
  expect(lightAt(0, DRONE.lies + DRONE.spared).bright).toBe(0)
})
