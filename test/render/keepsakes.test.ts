import { expect, it } from "vitest"
import { Mesh } from "three"
import { KEEPSAKES, keepsakeIdOf } from "@/src/sim/keepsakes"
import { game, guestAt, hall, room1, sceneOf, find, spotOf } from "./shownInn"

const [ID] = KEEPSAKES.map(keepsakeIdOf)

it("shows what a guest gave away on the floor of the room one is in", () => {
  const at = { kind: "floor", x: hall.x, y: hall.y } as const
  const all = Object.fromEntries(
    KEEPSAKES.map((kind) => [keepsakeIdOf(kind), at]),
  )
  const { scene } = sceneOf(game({ ann: hall }, { keepsakes: all }))
  const shapes = Object.keys(all).map((id) => {
    const mesh = find(scene, id) as Mesh
    expect(mesh.visible).toBe(true)
    return mesh.geometry
  })
  expect(new Set(shapes).size).toBe(KEEPSAKES.length)
  sceneOf(game({ ann: room1 }, { keepsakes: all }))
  expect(find(scene, ID).visible).toBe(false)
})

it("shows it in the hand of the guest who took it", () => {
  const guest = guestAt(hall)
  const keepsakes = { [ID]: { kind: "carried", by: guest.id } as const }
  const { scene } = sceneOf(
    game(
      { ann: { ...hall, x: hall.x + 6400 } },
      { guests: [guest], keepsakes },
    ),
  )
  expect(find(scene, ID).visible).toBe(true)
  const spot = spotOf(scene, ID)
  expect(spot.distanceTo(spotOf(scene, "ann"))).toBeGreaterThan(1)
})
