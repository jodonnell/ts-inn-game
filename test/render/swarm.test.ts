import { afterAll, describe, expect, it } from "vitest"
import type { Mesh } from "three"
import { createInnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/shared/render/space"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { insideFrontDoor } from "@/src/sim/ways"
import type { Place } from "@/src/sim/world"
import { shownIn } from "../shared/render/looking"

const inn = createInnScene(innWorld)
afterAll(() => inn.dispose())
const TILE = CONFIG.unitsPerTile
const INSIDE = insideFrontDoor(innWorld)!
const game = createGame(innWorld, { seed: 1, players: ["ann"] })

const withBees = (place: Place = INSIDE, step = 100): GameState => ({
  ...{ ...game, step },
  players: [{ id: "ann", place: innWorld.desk }],
  bees: { place, random: 1, rests: 10 },
})
const show = (
  current: GameState,
  previous = current,
  alpha = 0,
  isCalm = false,
) => {
  inn.show({ previous, current, alpha }, "ann", isCalm)
  inn.scene.updateMatrixWorld(true)
  return shownIn(inn.scene)
}
const swarm = () => inn.scene.getObjectByName("swarm") as Mesh
const corners = () => {
  const { array } = swarm().geometry.getAttribute("position")
  return Array.from(array)
}

describe("a swarm of bees", () => {
  it("is there only while it is about, in rooms that can be seen into", () => {
    expect(show(withBees())).toContain("swarm")
    const { bees: _, ...none } = withBees()
    void _
    expect(show(none)).not.toContain("swarm")
    const behind = innWorld.guestRooms["room-1"].guestDestination
    expect(show(withBees(behind))).not.toContain("swarm")
  })

  it("goes smoothly from where it was to where it is", () => {
    const place = { x: INSIDE.x - TILE / 5, y: INSIDE.y }
    show(withBees(place), withBees(), 0.5)
    const middle = toSpace({ x: INSIDE.x - TILE / 10, y: INSIDE.y })
    expect(swarm().position.x).toBeCloseTo(middle.x)
    expect(swarm().position.z).toBeCloseTo(middle.z)
  })

  it("has every bee fly about in the air, close to its middle", () => {
    show(withBees())
    const before = corners()
    for (let i = 0; i < before.length; i += 3) {
      const [x, y, z] = before.slice(i, i + 3)
      expect(Math.hypot(x, z)).toBeLessThan(1.5)
      expect(y).toBeGreaterThan(0.1)
      expect(y).toBeLessThan(2.5)
    }
    show(withBees(INSIDE, 103))
    expect(corners()).not.toEqual(before)
  })

  it("hangs still with reduced motion", () => {
    show(withBees(), undefined, 0, true)
    const before = corners()
    show(withBees(INSIDE, 103), undefined, 0, true)
    expect(corners()).toEqual(before)
  })
})
