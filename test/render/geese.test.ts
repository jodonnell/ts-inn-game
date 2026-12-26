import { afterAll, describe, expect, it } from "vitest"
import { Vector3, type SkinnedMesh } from "three"
import { createInnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/shared/render/space"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import {
  createGame,
  type GameState,
  type Goose,
  type GooseState,
} from "@/src/sim/state"
import { insideFrontDoor } from "@/src/sim/ways"
import { shownIn } from "../shared/render/looking"

const inn = createInnScene(innWorld)
afterAll(() => inn.dispose())
const TILE = CONFIG.unitsPerTile
const INSIDE = insideFrontDoor(innWorld)!
const game = createGame(innWorld, { seed: 1, players: ["ann"] })

const withGoose = (
  goose: GooseState | Partial<Goose>,
  change: Partial<GameState> = {},
): GameState => ({
  ...{ ...game, step: 100 },
  players: [{ id: "ann", place: innWorld.desk }],
  goose:
    typeof goose === "string"
      ? goose
      : { ...{ place: INSIDE, does: "stalks", since: 100 }, ...goose },
  ...change,
})
const show = (current: GameState, previous = current, alpha = 0) => {
  inn.show({ previous, current, alpha }, "ann")
  inn.scene.updateMatrixWorld(true)
  return shownIn(inn.scene)
}
const goose = () => inn.scene.getObjectByName("goose") as SkinnedMesh

/** How it holds itself after it has done this for a second. */
const poseOf = (change: Partial<Goose>) => {
  for (let i = 0; i <= CONFIG.stepsPerSecond; i += 1)
    show(withGoose(change, { step: 100 + i }))
  return goose().skeleton.bones.map((bone) => bone.matrix.elements.slice())
}

describe("the goose", () => {
  it("is there only while it is about, in rooms that can be seen into", () => {
    expect(show(withGoose({}))).toContain("goose")
    for (const state of ["notYet", "gone"] as const)
      expect(show(withGoose(state))).not.toContain("goose")
    const behind = innWorld.guestRooms["room-1"].guestDestination
    expect(show(withGoose({ place: behind }))).not.toContain("goose")
  })

  it("goes smoothly from where it was to where it is, facing that way", () => {
    const place = { x: INSIDE.x - TILE / 5, y: INSIDE.y }
    show(withGoose({ place }), withGoose({}), 0.5)
    const { x, z } = goose().position
    const middle = toSpace({ x: INSIDE.x - TILE / 10, y: INSIDE.y })
    expect(x).toBeCloseTo(middle.x)
    expect(z).toBeCloseTo(middle.z)
    for (let i = 1; i < 40; i += 1)
      show(withGoose({ place }, { step: 100 + i }), withGoose({}), 0.5)
    const ahead = new Vector3(0, 0, 1).applyQuaternion(goose().quaternion)
    expect(ahead.x).toBeCloseTo(-1, 1)
  })

  it("faces where it is about to charge as it hisses, with its wings spread", () => {
    const to = { x: INSIDE.x + 3 * TILE, y: INSIDE.y }
    const hissing = poseOf({ does: "hisses", to })
    const ahead = new Vector3(0, 0, 1).applyQuaternion(goose().quaternion)
    expect(ahead.x).toBeCloseTo(1, 1)
    expect(hissing).not.toEqual(poseOf({ does: "stalks" }))
  })

  it("leaps at a door that it bangs at", () => {
    const [{ id }] = innWorld.rooms.lobby.doors
    const places = Array.from({ length: 10 }, (_, i) => {
      show(withGoose({ does: "bangs", door: id }, { step: 100 + i }))
      return goose().position.length().toFixed(3)
    })
    expect(new Set(places).size).toBeGreaterThan(3)
  })
})
