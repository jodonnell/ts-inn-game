import { afterAll, describe, expect, it } from "vitest"
import { Vector3 } from "three"
import { createInnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/shared/render/space"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState, type Hen } from "@/src/sim/state"
import type { Place } from "@/src/sim/world"
import { shownIn } from "../shared/render/looking"

const inn = createInnScene(innWorld)
afterAll(() => inn.dispose())
const { desk } = innWorld
const { hallwayEntrance: FAR } = innWorld.guestRooms["room-5"]
const game = createGame(innWorld, { seed: 1, players: ["ann"] })
const TILE = CONFIG.unitsPerTile
const beside = (tiles: number): Place => ({
  x: desk.x + tiles * TILE,
  y: desk.y,
})

const withHen = (hen: Hen | undefined, step = 100): GameState => {
  const { mud: _, ...rest } = game
  void _
  return {
    ...{ ...rest, step, mud: [], players: [{ id: "ann", place: desk }] },
    ...(hen && { hen }),
  }
}
const birdAt = (place: Place): Hen => ({
  bird: { place, random: 1, sits: 1, lays: 0 },
  laid: 0,
  eggs: [],
})
const show = (current: GameState, previous = current, alpha = 1) => {
  inn.show({ previous, current, alpha }, "ann")
  inn.scene.updateMatrixWorld(true)
  return shownIn(inn.scene)
}
const count = (names: readonly string[], name: string) =>
  names.filter((each) => each === name).length

describe("the hen", () => {
  it("is there while she is about, in rooms that can be seen into", () => {
    expect(show(withHen(birdAt(beside(2))))).toContain("hen")
    expect(show(withHen(birdAt(FAR)))).not.toContain("hen")
    expect(show(withHen(undefined))).not.toContain("hen")
  })

  it("goes smoothly to where she is, facing that way", () => {
    const [from, to] = [beside(2), beside(2.25)]
    show(withHen(birdAt(to)), withHen(birdAt(from), 99), 0.5)
    const hen = inn.scene.getObjectByName("hen")!.parent!
    expect(hen.position.x).toBeCloseTo(toSpace(beside(2.125)).x)
    for (let i = 1; i < 40; i += 1)
      show(withHen(birdAt(to), 100 + i), withHen(birdAt(from), 99 + i), 0.5)
    const ahead = new Vector3(0, 0, 1).applyQuaternion(hen.quaternion)
    expect(ahead.x).toBeCloseTo(1, 1)
  })

  it("leaves eggs that are seen, each where it lies", () => {
    const eggs = [2, 3].map((tiles, i) => ({
      id: `egg-${i}`,
      place: beside(tiles),
    }))
    const names = show(withHen({ laid: 2, eggs }))
    expect(count(names, "egg")).toBe(2)
    expect(names).not.toContain("hen")
    expect(count(show(withHen({ laid: 2, eggs: [eggs[0]] })), "egg")).toBe(1)
    expect(show(withHen(undefined))).not.toContain("egg")
  })

  it("has a broken one look like that, and not like mud", () => {
    const patch = { ...CONFIG.mudPatch, ...beside(2), work: 0 }
    const names = show({
      ...withHen(undefined),
      mud: [
        { ...patch, id: "mud-5-egg-0" },
        { ...patch, x: beside(4).x, id: "mud-5-gus" },
      ],
    })
    expect([count(names, "yolk"), count(names, "mud")]).toEqual([1, 1])
  })
})
