import { describe, expect, it } from "vitest"
import { Box3, Mesh, Vector3, type Object3D, type Scene } from "three"
import { doorOf, kitchenDoorOf } from "@/src/sim/doors"
import type { GameState } from "@/src/sim/state"
import { seenAt, shownIn } from "../shared/render/looking"
import { builtInn, find, game, hall } from "./shownInn"
import { still } from "./still"
import { quietInn as world } from "../quietInn"

const ROOMS = Object.keys(world.guestRooms)
const boardsOf = (scene: Scene, room: string) =>
  find(scene, `planks ${doorOf(world, room)!.id}`)
const middleOf = (object: Object3D) =>
  new Box3().setFromObject(object).getCenter(new Vector3())
/** The rooms whose doors have boards across them, as they are seen from the hallway. */
const boardedIn = (scene: Scene) => {
  const shown = shownIn(scene)
  return ROOMS.filter((room) =>
    shown.includes(`planks ${doorOf(world, room)!.id}`),
  )
}

describe("the boards across the door of a closed room", () => {
  const stateWith = (closedRooms: readonly string[]) =>
    game({ ann: hall, bob: hall }, { closedRooms })

  it.each(ROOMS)("are seen from the hallway: %s", (room) => {
    const { scene, show } = builtInn()
    show(still(stateWith([room])), "ann")
    scene.updateMatrixWorld()
    expect(boardedIn(scene)).toEqual([room])
    const boards = boardsOf(scene, room)
    expect(seenAt(scene, middleOf(boards))).toBe(boards.name)
  })

  it("come and go with the state, for each player", () => {
    const { scene, show } = builtInn()
    const [first, second, ...others] = ROOMS
    for (const closed of [[], [second], [first, ...others], ROOMS, []])
      for (const player of ["ann", "bob"]) {
        show(still(stateWith(closed)), player)
        expect(boardedIn(scene)).toEqual(closed)
      }
  })

  it("are there from the start, for nothing to be made as a room closes", () => {
    const { scene, show } = builtInn()
    const allIn = () => {
      const all = new Set<unknown>()
      scene.traverse((each) => {
        if (each instanceof Mesh) all.add(each.geometry).add(each.material)
      })
      return all
    }
    show(still(stateWith([])), "ann")
    const before = allIn()
    show(still(stateWith(ROOMS)), "ann")
    expect(allIn()).toEqual(before)
    for (const each of allIn()) expect(before.has(each)).toBe(true)
  })

  it("take up no more than the frame, for a low door to hide no more than it did", () => {
    const { scene } = builtInn()
    scene.updateMatrixWorld()
    for (const room of ROOMS) {
      const boards = boardsOf(scene, room)
      if (boards.parent?.name !== "frame") continue
      const { min, max } = new Box3().setFromObject(boards)
      const frame = (boards.parent as Mesh).geometry
      frame.computeBoundingBox()
      expect(min.x).toBeGreaterThanOrEqual(frame.boundingBox!.min.x)
      expect(max.x).toBeLessThanOrEqual(frame.boundingBox!.max.x)
    }
  })
})

it("has boards across the kitchen's door too, until that is open", () => {
  const { scene, show } = builtInn()
  const { id, to } = kitchenDoorOf(world)!
  const lobby = world.rooms[to.room].markers[to.marker]
  const isBoarded = (kitchen: GameState["kitchen"]) => {
    show(still(game({ ann: lobby }, { kitchen })), "ann")
    return shownIn(scene).includes(`planks ${id}`)
  }
  expect([null, { opensOn: 1 }, { opensOn: 0 }].map(isBoarded)).toEqual([
    ...[true, true, false],
  ])
})

it("asks nobody to make up a closed room, by a card on its door", () => {
  const { scene, show } = builtInn()
  const [unmade] = ROOMS
  const cards = (closedRooms: readonly string[]) => {
    show(still(game({ ann: hall }, { closedRooms })), "ann")
    return shownIn(scene).filter((name) => name === "make up room").length
  }
  expect(cards([unmade])).toBe(cards([]) - 1)
})
