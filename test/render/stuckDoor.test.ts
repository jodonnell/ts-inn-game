import { describe, expect, it } from "vitest"
import type { Object3D } from "three"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { middleOf, type Place } from "@/src/sim/world"
import { DUG } from "../sim/dug"
import { at, DAY, HOUR } from "../sim/saturday"
import { isSeeThrough, shownIn } from "../shared/render/looking"
import { builtOnce, game } from "./shownInn"

/* The other door of the cellar as it is drawn: see src/render/stuckDoor.ts. */

const { markers, stuckDoor } = world.rooms[world.cellar!]
const inn = builtOnce(undefined, world)

const PARTS = ["stuck door", "stuck door frame"]
const partsIn = (scene: Object3D) =>
  PARTS.map((name) => scene.getObjectByName(name)!)

const sceneWith = (junk: GameState["junk"], place: Place) => {
  const { scene, show } = inn()
  const state = at(game({ ann: place }, { playFrom: 0, junk }), DAY + 12 * HOUR)
  show({ previous: state, current: state, alpha: 0 }, "ann", true)
  return scene
}

describe("the other door of the cellar", () => {
  it("is drawn once it has come into view", () => {
    const { entrance } = markers
    for (const name of PARTS) {
      expect(shownIn(sceneWith({}, entrance))).not.toContain(name)
      expect(shownIn(sceneWith(DUG, entrance))).toContain(name)
    }
  })

  it("is seen through by who stands right behind it, and else is not", () => {
    const seenFrom = (place: Place) =>
      partsIn(sceneWith(DUG, place)).map(isSeeThrough)
    expect(seenFrom(markers.entrance)).toEqual([false, false])
    expect(seenFrom(middleOf(stuckDoor!))).toEqual([true, true])
  })
})
