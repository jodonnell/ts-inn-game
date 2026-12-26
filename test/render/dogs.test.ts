import { afterAll, describe, expect, it } from "vitest"
import { Vector3, type SkinnedMesh } from "three"
import { createInnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/shared/render/space"
import { bedOf, spotInBed } from "@/src/sim/beds"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type Dog, type GameState } from "@/src/sim/state"
import { insideFrontDoor } from "@/src/sim/ways"
import { finderIn } from "./finding"
import { isSeeThrough, shownIn } from "../shared/render/looking"

const inn = createInnScene(innWorld)
afterAll(() => inn.dispose())
const TILE = CONFIG.unitsPerTile
const INSIDE = insideFrontDoor(innWorld)!
const game = createGame(innWorld, { seed: 1, players: ["ann"] })

const withDog = (
  dog: Partial<Dog> | null,
  change: Partial<GameState> = {},
): GameState => ({
  ...{ ...game, step: 100 },
  players: [{ id: "ann", place: innWorld.desk }],
  ...(dog && {
    dog: {
      ...{ place: INSIDE, owner: "gus", random: 1, does: "heels" },
      ...{ sinceMud: 0, ...dog },
    },
  }),
  ...change,
})
const show = (current: GameState, previous = current, alpha = 0) => {
  inn.show({ previous, current, alpha }, "ann")
  return shownIn(inn.scene)
}
const find = finderIn(inn.scene)
const dog = () => find<SkinnedMesh>("dog")
/** Every corner of him, once he has done this for two seconds. */
const cornersOf = (does: Partial<Dog>, change: Partial<GameState> = {}) => {
  for (let i = 0; i <= 2 * CONFIG.stepsPerSecond; i += 1)
    show(withDog(does, { ...change, step: 100 + i }))
  dog().updateWorldMatrix(true, false)
  dog().updateMatrixWorld(true)
  const { count } = dog().geometry.getAttribute("position")
  return Array.from({ length: count }, (_, i) =>
    dog().getVertexPosition(i, new Vector3()).applyMatrix4(dog().matrixWorld),
  )
}
const top = (corners: readonly Vector3[]) =>
  corners.reduce((most, { y }) => Math.max(most, y), -Infinity)
const bottom = (corners: readonly Vector3[]) =>
  corners.reduce((least, { y }) => Math.min(least, y), Infinity)

describe("the dog", () => {
  it("is there only while there is one, in rooms that can be seen into", () => {
    expect(show(withDog({}))).toContain("dog")
    expect(show(withDog(null))).not.toContain("dog")
    const behind = innWorld.guestRooms["room-1"].guestDestination
    expect(show(withDog({ place: behind }))).not.toContain("dog")
  })

  it("goes smoothly from where he was to where he is, facing that way", () => {
    const place = { x: INSIDE.x - TILE / 5, y: INSIDE.y }
    show(withDog({ place }), withDog({}), 0.5)
    const { x, z } = dog().position
    const middle = toSpace({ x: INSIDE.x - TILE / 10, y: INSIDE.y })
    expect(x).toBeCloseTo(middle.x)
    expect(z).toBeCloseTo(middle.z)
    for (let i = 1; i < 40; i += 1)
      show(withDog({ place }, { step: 100 + i }), withDog({}), 0.5)
    const ahead = new Vector3(0, 0, 1).applyQuaternion(dog().quaternion)
    expect(ahead.x).toBeCloseTo(-1, 1)
  })

  it("stands on the floor, nearly as tall as a person, and lies down to rest", () => {
    const stands = cornersOf({})
    expect(bottom(stands)).toBeCloseTo(0, 1)
    expect(top(stands)).toBeGreaterThan(1)
    const lies = cornersOf({ does: "rests" })
    expect(bottom(lies)).toBeGreaterThan(-0.03)
    expect(top(lies)).toBeLessThan(0.75 * top(stands))
  })

  it("naps up on the bed", () => {
    const bed = bedOf(innWorld, "room-1")!
    const place = spotInBed(bed, 0)
    const near = innWorld.guestRooms["room-1"].guestDestination
    const players = [{ id: "ann", place: near }]
    const naps = cornersOf({ does: "naps", room: "room-1", place }, { players })
    expect(bottom(naps)).toBeGreaterThan(0.2)
  })

  it("opens his mouth as he barks at a door, which he looks at", () => {
    const [{ id }] = innWorld.rooms.lobby.doors
    const poses = Array.from({ length: 40 }, (_, i) => {
      show(withDog({ barks: { door: id, since: 100 } }, { step: 100 + i }))
      dog().updateMatrixWorld()
      return dog()
        .skeleton.bones.map((bone) => bone.matrix.elements.join())
        .join()
    })
    expect(new Set(poses).size).toBeGreaterThan(5)
  })
})

it("is seen through a shut door that he barks at from behind it", () => {
  const door = innWorld.rooms.hallway.doors.find(
    ({ to }) => to.room === "lobby",
  )!
  const place = innWorld.rooms.hallway.markers["lobby-door"]
  const near = { x: place.x - 8 * TILE, y: place.y }
  const players = [{ id: "ann", place: near }]
  /** How many meshes of the scene are seen through. */
  const faintWith = (dog: Partial<Dog> | null) => {
    for (let i = 0; i <= CONFIG.stepsPerSecond; i += 1)
      show(withDog(dog, { players, step: 100 + i }))
    let count = 0
    inn.scene.traverse((each) => {
      const { material } = each as SkinnedMesh
      if (material && isSeeThrough(each)) count += 1
    })
    return count
  }
  const without = faintWith(null)
  const barks = { door: door.id, since: 100 }
  expect(faintWith({ place, barks })).toBeGreaterThan(without)
})
