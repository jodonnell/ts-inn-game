import { expect, it } from "vitest"
import { Box3, Mesh } from "three"
import type { GameState } from "@/src/sim/state"
import { innWorld as world } from "@/src/sim/rooms"
import { rugShapes, RUG_HEIGHT } from "@/src/render/rugs"
import { join } from "@/src/shared/render/shapes"
import { areaOf } from "@/src/render/areas"
import { CONFIG } from "@/src/sim/config"
import { shownIn } from "../shared/render/looking"
import { builtInn, find, game, hall, lobby as inLobby } from "./shownInn"
import { still } from "./still"

const { lobby } = world.rooms
const MAT = "doormat from the shop"
const { scene, show } = builtInn()
const showWith = (innOwns: GameState["innOwns"]) =>
  show(still(game({ ann: inLobby, bob: hall }, { innOwns })), "ann")

it("lies inside the front door once it is bought, and not before", () => {
  showWith([])
  expect(shownIn(scene)).not.toContain(MAT)
  showWith(["doormat"])
  expect(shownIn(scene)).toContain(MAT)
  showWith([])
  expect(shownIn(scene)).not.toContain(MAT)
})

it("lies on the rug there, before the door, and under any mud", () => {
  scene.updateMatrixWorld()
  const mat = new Box3().setFromObject(find(scene, MAT))
  const door = areaOf(lobby.frontDoor!, CONFIG)
  expect(mat.min.x).toBeGreaterThan(door.x)
  expect(mat.max.x).toBeLessThan(door.x + door.width)
  expect(mat.min.z).toBeGreaterThan(door.z)
  const rug = lobby.scenery.rugs.find(({ kind }) => kind === "welcome")!
  const under = new Box3().setFromObject(
    new Mesh(join(rugShapes("welcome", areaOf(rug, CONFIG)))),
  )
  expect(mat.max.z).toBeLessThan(under.max.z)
  expect(mat.max.y).toBeGreaterThan(under.max.y)
  expect(mat.max.y).toBeLessThanOrEqual(RUG_HEIGHT)
})
