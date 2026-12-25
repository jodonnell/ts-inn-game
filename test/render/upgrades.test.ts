import { describe, expect, it } from "vitest"
import { Box3, Mesh, type Scene } from "three"
import { bedIdOf } from "@/src/sim/betterBeds"
import { CONFIG } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import { roomAt, type Place } from "@/src/sim/world"
import { shownIn } from "./looking"
import { builtInn, find, game, hall, lobby } from "./shownInn"
import { still } from "./still"
import { quietInn as world } from "../quietInn"

/*
 * What the inn has bought and one can see: see upgrades.ts in src/render.
 */

type Thing = GameState["innOwns"][number]

/** What each is called in the picture, and where somebody is who sees it. */
const SEEN: readonly (readonly [Thing, string, Place])[] = [
  ["tipJar", "tip jar", lobby],
  ...Object.keys(world.guestRooms).map(
    (room) =>
      [
        ...([bedIdOf(room), `${room}: bed crown`] as const),
        world.guestRooms[room].guestDestination,
      ] as const,
  ),
]

const showing = (innOwns: readonly Thing[], place: Place) => {
  const { scene, show } = builtInn()
  show(still(game({ ann: place }, { innOwns })), "ann")
  return scene
}
const meshesIn = (scene: Scene) => {
  const all = new Set<unknown>()
  scene.traverse((each) => {
    if (each instanceof Mesh) all.add(each.geometry).add(each.material)
  })
  return all
}

describe.each(SEEN)("%s", (id, name, place) => {
  it("is there once the inn has bought it, for who is in its room", () => {
    expect(shownIn(showing([], place))).not.toContain(name)
    expect(shownIn(showing([id], place))).toContain(name)
    if (place !== hall) expect(shownIn(showing([id], hall))).not.toContain(name)
  })

  it("is made at the start, for nothing to be made as it is bought", () => {
    const before = meshesIn(showing([], place))
    expect(meshesIn(showing([id], place))).toEqual(before)
  })

  it("is in nobody's way", () => {
    const scene = showing([id], place)
    scene.updateMatrixWorld()
    const { min, max } = new Box3().setFromObject(find(scene, name))
    const { furniture, fixtures, walls } = world.rooms[roomAt(world, place)]
    // Over a piece of furniture, or on or at a wall
    const [x, z] = [(min.x + max.x) / 2, (min.z + max.z) / 2].map(
      (each) => each * CONFIG.unitsPerTile,
    )
    const solid = [...furniture, ...fixtures, ...walls]
    const isOver = solid.some(
      (area) =>
        x >= area.x &&
        x <= area.x + area.width &&
        z >= area.y &&
        z <= area.y + area.height + CONFIG.unitsPerTile / 4,
    )
    expect(isOver).toBe(true)
  })
})
