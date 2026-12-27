import { expect, it } from "vitest"
import { Mesh } from "three"
import { STORY_THINGS, thingIdOf } from "@/src/sim/keepsakes"
import { game, hall, room1, sceneOf, find } from "./shownInn"

const [ID] = STORY_THINGS.map(thingIdOf)

it("shows what is left in a story on the floor of the room one is in", () => {
  const at = { kind: "floor", x: hall.x, y: hall.y } as const
  const all = Object.fromEntries(
    STORY_THINGS.map((kind) => [thingIdOf(kind), at]),
  )
  const { scene } = sceneOf(game({ ann: hall }, { keepsakes: all }))
  const shapes = Object.keys(all).map((id) => {
    const mesh = find(scene, id) as Mesh
    expect(mesh.visible).toBe(true)
    return mesh.geometry
  })
  expect(new Set(shapes).size).toBe(STORY_THINGS.length)
  sceneOf(game({ ann: room1 }, { keepsakes: all }))
  expect(find(scene, ID).visible).toBe(false)
})
