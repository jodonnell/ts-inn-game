import { afterAll, describe, expect, it } from "vitest"
import { Box3 } from "three"
import { createInnScene } from "@/src/render/innScene"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState, type Raccoon } from "@/src/sim/state"
import type { Place } from "@/src/sim/world"
import { shownIn } from "../shared/render/looking"

const inn = createInnScene(innWorld)
afterAll(() => inn.dispose())
const [{ guestDestination, hallwayEntrance }] = Object.values(
  innWorld.guestRooms,
)
const game = createGame(innWorld, { seed: 1, players: ["ann"] })
const withRaccoon = (
  place: Place,
  change: Partial<Raccoon> = {},
): GameState => ({
  ...{ ...game, players: [{ id: "ann", place: guestDestination }] },
  raccoon: { ...{ place, random: 1, sits: 1, loot: 0 }, ...change },
})
const show = (current: GameState, previous = current) => {
  inn.show({ previous, current, alpha: 0 }, "ann")
  inn.scene.updateMatrixWorld(true)
  return shownIn(inn.scene)
}
const body = () => inn.scene.getObjectByName("raccoon")!

describe("a raccoon", () => {
  it("is there only while it is about, in rooms that can be seen into", () => {
    expect(show(withRaccoon(guestDestination))).toContain("raccoon")
    // The door to the hallway is shut.
    expect(show(withRaccoon(hallwayEntrance))).not.toContain("raccoon")
    expect(show(game)).not.toContain("raccoon")
  })

  it("is a good deal larger than the mouse", () => {
    const [[room]] = Object.entries(innWorld.guestRooms).filter(
      ([, { mouse }]) => mouse,
    )
    const mouse = { place: guestDestination, random: 1, sits: 1 }
    show({ ...withRaccoon(guestDestination), mice: { [room]: mouse } })
    const heightOf = (name: string) =>
      new Box3().setFromObject(inn.scene.getObjectByName(name)!, true).max.y
    expect(heightOf("raccoon")).toBeGreaterThan(
      1.4 * heightOf(`${room}: mouse`),
    )
  })

  it("paws at a bin that it digs in", () => {
    const heldIn = (change: Partial<Raccoon>) => {
      show({ ...game, step: 50 })
      for (let step = 100; step < 160; step += 1)
        show({ ...withRaccoon(guestDestination, change), step })
      const { y } = body().rotation
      const box = new Box3().setFromObject(body(), true)
      return [y, box.max.y, box.max.z].map((n) => +n.toFixed(3))
    }
    const digs = heldIn({ does: "digs", sits: CONFIG.raccoon.digSteps })
    expect(digs).not.toEqual(heldIn({ flees: true, sits: 9 }))
  })
})
