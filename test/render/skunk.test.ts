import { afterAll, describe, expect, it } from "vitest"
import { InstancedMesh, Vector3, type SkinnedMesh } from "three"
import { createInnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/shared/render/space"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState, type Skunk } from "@/src/sim/state"
import { insideFrontDoor } from "@/src/sim/ways"
import { roomAt } from "@/src/sim/world"
import { shownIn } from "../shared/render/looking"

const inn = createInnScene(innWorld)
afterAll(() => inn.dispose())
const INSIDE = insideFrontDoor(innWorld)!
const LOBBY = roomAt(innWorld, INSIDE)
const game = createGame(innWorld, { seed: 1, players: ["ann"] })
const calm: GameState = {
  ...{ ...game, step: 100 },
  players: [{ id: "ann", place: innWorld.desk }],
}
const withSkunk = (change: Partial<Skunk> = {}, step = 100): GameState => ({
  ...{ ...calm, step },
  skunk: { ...{ place: INSIDE, does: "sits", since: 100 }, ...change },
})
const show = (current: GameState) => {
  inn.show({ previous: current, current, alpha: 0 }, "ann")
  inn.scene.updateMatrixWorld(true)
  return shownIn(inn.scene)
}
const skunk = () => inn.scene.getObjectByName("skunk") as SkinnedMesh
const puffs = () => inn.scene.getObjectByName("stench") as InstancedMesh

/** How high its highest corner is after it has done this for a second. */
const topOf = (does: Skunk["does"]) => {
  for (let i = 0; i <= CONFIG.stepsPerSecond; i += 1)
    show(withSkunk({ does }, 100 + i))
  const mesh = skunk()
  const at = new Vector3()
  const count = mesh.geometry.getAttribute("position").count
  return Array.from(
    { length: count },
    (_, i) => mesh.getVertexPosition(i, at).y,
  ).reduce((most, y) => Math.max(most, y), 0)
}

describe("the skunk", () => {
  it("is there only while it is about, in rooms that can be seen into", () => {
    expect(show(withSkunk())).toContain("skunk")
    const { x, z } = toSpace(INSIDE)
    expect(skunk().position.x).toBeCloseTo(x)
    expect(skunk().position.z).toBeCloseTo(z)
    expect(show(calm)).not.toContain("skunk")
    const behind = innWorld.guestRooms["room-1"].guestDestination
    expect(show(withSkunk({ place: behind }))).not.toContain("skunk")
  })

  it("holds its tail up as a warning, for all to see", () => {
    expect(topOf("warns")).toBeGreaterThan(topOf("sits") + 0.1)
  })

  it("is one shape of few triangles", () => {
    const { count } = skunk().geometry.getAttribute("position")
    expect(count / 3).toBeLessThan(5000)
  })
})

describe("the smell of it", () => {
  it("isn't seen while there is none", () => {
    expect(show(calm)).not.toContain("stench")
  })

  it("goes along with who reeks", () => {
    const [ann] = calm.players
    const reeks = { left: 10, work: 0 }
    expect(show({ ...calm, players: [{ ...ann, reeks }] })).toContain("stench")
    expect(puffs().count).toBeGreaterThan(2)
  })

  it("fills the room that it has sprayed in, but none that isn't shown", () => {
    const left = CONFIG.skunk.fumesSteps
    expect(show({ ...calm, fumes: { room: LOBBY, left } })).toContain("stench")
    const many = puffs().count
    show({ ...calm, fumes: { room: LOBBY, left: left / 5 } })
    expect(puffs().count).toBeLessThan(many)
    const other = { ...calm, fumes: { room: "room-1", left } }
    expect(show(other)).not.toContain("stench")
  })

  it("bursts out of it as it sprays", () => {
    expect(show(withSkunk({ does: "sprays" }, 110))).toContain("stench")
  })
})
