import { expect, it, vi } from "vitest"
import { Group, Object3D, Vector3 } from "three"
import { restUnseen } from "@/src/render/unseen"
import type { InnScene } from "@/src/render/innScene"
import { roomsInView } from "@/src/sim/doors"
import { quietInn as innWorld } from "../quietInn"
import { game, lobby, ownSceneOf, room3 } from "./shownInn"
import { still } from "./still"

/** Something in a group in a scene, that is moved with the group. */
const setUp = () => {
  const [scene, room, thing] = [new Group(), new Group(), new Object3D()]
  scene.add(room)
  room.add(thing)
  thing.position.x = 1
  restUnseen(room)
  const whereIs = () => new Vector3().setFromMatrixPosition(thing.matrixWorld).x
  return { scene, room, whereIs }
}

it("has what is shown where it belongs", () => {
  const { scene, room, whereIs } = setUp()
  scene.updateMatrixWorld()
  expect(whereIs()).toBe(1)
  room.position.x = 10
  scene.updateMatrixWorld()
  expect(whereIs()).toBe(11)
})

it("leaves alone what isn't shown, and has it where it belongs once it is", () => {
  const { scene, room, whereIs } = setUp()
  scene.updateMatrixWorld()
  room.visible = false
  room.position.x = 10
  scene.updateMatrixWorld()
  expect(whereIs()).toBe(1)
  // Also if the scene has moved meanwhile, and stands still again
  scene.position.x = 100
  scene.updateMatrixWorld()
  scene.updateMatrixWorld()
  room.visible = true
  scene.updateMatrixWorld()
  expect(whereIs()).toBe(111)
})

/** The things that a picture works out the place of. */
const workedOutIn = ({ scene }: InnScene) => {
  const worked = new Set<Object3D>()
  const spy = vi
    .spyOn(Object3D.prototype, "updateMatrix")
    .mockImplementation(function (this: Object3D) {
      worked.add(this)
      this.matrix.compose(this.position, this.quaternion, this.scale)
      this.matrixWorldNeedsUpdate = true
    })
  scene.updateMatrixWorld()
  spy.mockRestore()
  return worked
}

it("goes through no room of the inn that isn't shown", () => {
  const state = game({ ann: lobby, bob: room3 })
  const inn = ownSceneOf(state)
  const furnitureIn = (playerId: string) => {
    inn.show(still(state), playerId)
    const worked = [...workedOutIn(inn)]
    return worked.filter(({ name }) => name === "furniture").length
  }
  const furnished = (room: string) =>
    roomsInView(innWorld, state.doors, room).filter(
      (each) => innWorld.rooms[each].furniture.length > 0,
    ).length
  expect(furnitureIn("ann")).toBe(furnished("lobby"))
  expect(furnitureIn("bob")).toBe(furnished("room-3"))
  inn.dispose()
})
