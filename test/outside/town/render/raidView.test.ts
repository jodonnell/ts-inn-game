import { Group, Mesh, MeshLambertMaterial } from "three"
import { expect, it } from "vitest"
import { createRaidView } from "@/src/outside/combat/render/raid/raidView"
import { arenaOf } from "@/src/outside/town/sim/arenaOf"
import { LAKESIDE_PLACES } from "@/src/outside/town/sim/map/lakeside"

const TILE = 3200

it("has one see for the other, and turns with who looks", () => {
  const view = createRaidView(arenaOf("street"))
  // On the highway, where nothing is in the way to the west and the east
  const { at } = LAKESIDE_PLACES.find(({ id }) => id === "highway")!
  const ann = { x: at.x * TILE, y: at.y * TILE }
  const before = { x: ann.x + 5 * TILE, y: ann.y }
  const behind = { x: ann.x - 5 * TILE, y: ann.y }
  view.look([{ id: "ann", ...ann, aim: 0, stands: null }], 0, 1)
  expect(view.isInSight(before)).toBe(true)
  expect(view.isInSight(behind)).toBe(false)
  view.look(
    [
      { id: "ann", ...ann, aim: 0, stands: null },
      { id: "bob", ...ann, aim: 2048, stands: null },
    ],
    ...([0, 1] as const),
  )
  expect(view.isInSight(behind)).toBe(true)
})

it("darkens what is solid, also what comes into the scene later", () => {
  const view = createRaidView(arenaOf("street"))
  const scene = new Group()
  const material = new MeshLambertMaterial({ vertexColors: true })
  scene.add(new Mesh(undefined, material))
  view.cover(scene)
  expect(material.customProgramCacheKey()).toContain("fog")
  const later = new MeshLambertMaterial()
  scene.add(new Mesh(undefined, later))
  view.cover(scene)
  expect(later.customProgramCacheKey()).toContain("fog")
  // And nothing twice
  expect(material.customProgramCacheKey().split("fog").length).toBe(2)
})
