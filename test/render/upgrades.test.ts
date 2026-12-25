import { describe, expect, it } from "vitest"
import { Box3, Mesh, type Scene } from "three"
import { isStuckIn } from "@/src/sim/walking"
import { bedIdOf } from "@/src/sim/betterBeds"
import { CONFIG } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import type { Place } from "@/src/sim/world"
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
  ["parrot", "parrot", lobby],
  ["portrait", "portrait of the manager", lobby],
  ["vendingMachine", "vending machine", hall],
  ...Object.keys(world.guestRooms).map(
    (room) =>
      [
        ...([bedIdOf(room), `${room}: bed crown`] as const),
        world.guestRooms[room].guestDestination,
      ] as const,
  ),
  ...Object.keys(world.guestRooms).map(
    (room) =>
      [
        ...(["earplugs", `${room}: earplugs`] as const),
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

describe.each(SEEN)("%s, %s", (id, name, place) => {
  it("is there once the inn has bought it, for who is in its room", () => {
    expect(shownIn(showing([], place))).not.toContain(name)
    expect(shownIn(showing([id], place))).toContain(name)
    const elsewhere = place === hall ? lobby : hall
    expect(shownIn(showing([id], elsewhere))).not.toContain(name)
  })

  it("is made at the start, for nothing to be made as it is bought", () => {
    const before = meshesIn(showing([], place))
    expect(meshesIn(showing([id], place))).toEqual(before)
  })

  it("is in nobody's way, as nobody can stand where it is", () => {
    const scene = showing([id], place)
    scene.updateMatrixWorld()
    const { min, max } = new Box3().setFromObject(find(scene, name))
    const { doors } = game({})
    const across = (from: number, to: number) =>
      [0.02, 0.25, 0.5, 0.75, 0.98].map((share) =>
        Math.round((from + share * (to - from)) * CONFIG.unitsPerTile),
      )
    for (const x of across(min.x, max.x))
      for (const y of across(min.z, max.z))
        expect(isStuckIn(world, doors, { x, y }, CONFIG), `${x}, ${y}`).toBe(
          true,
        )
  })
})
