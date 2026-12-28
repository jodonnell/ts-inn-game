import { Box3, type Mesh } from "three"
import { afterAll, beforeAll, expect, it } from "vitest"
import { createLarderView } from "@/src/game/render/larder"
import type { WholeState } from "@/src/game/sim/state"
import { createInnScene, type InnScene } from "@/src/render/innScene"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { placeOf } from "@/src/sim/world"
import { begun, withAt, withTown } from "../sim/days"

/* What there is of food and water stands on the larder, to be counted at a glance. */

const { unitsPerTile: TILE } = CONFIG
const CLOSET = "supply-closet"
const larder = innWorld.rooms[CLOSET].furniture.find(
  ({ kind }) => kind === "larder",
)!
let inn: InnScene
beforeAll(() => {
  inn = createInnScene(
    ...([innWorld, CONFIG, undefined, undefined, undefined] as const),
    ...([undefined, undefined, [createLarderView]] as const),
  )
})
afterAll(() => inn.dispose())

const inCloset = withAt(
  begun(),
  placeOf(innWorld.rooms, { room: CLOSET, marker: "entrance" }),
)
const stocked = (more: Readonly<{ food?: number; water?: number }>) =>
  withTown(inCloset, { stock: { ...begun().town!.stock, ...more } })

/** The boxes round each piece that is seen, by its name. */
const seen = (state: WholeState, what: "food" | "water") => {
  inn.show({ previous: state, current: state, alpha: 1 }, "ann")
  const all: Mesh[] = []
  inn.scene.traverseVisible((each) => {
    if (each.name.startsWith(`${what} in the larder`)) all.push(each as Mesh)
  })
  return all.map((each) => new Box3().setFromObject(each))
}

it("has as many crates of each as there are, side by side on its boards", () => {
  expect(seen(stocked({ food: 0, water: 0 }), "food")).toEqual([])
  expect(seen(stocked({ food: 2, water: 1 }), "food")).toHaveLength(2)
  expect(seen(stocked({ food: 2, water: 1 }), "water")).toHaveLength(1)
  const full = stocked({ food: 99, water: 99 })
  const all = [...seen(full, "food"), ...seen(full, "water")]
  expect(all.length).toBeGreaterThanOrEqual(12)
  for (const [i, box] of all.entries()) {
    expect(box.min.x).toBeGreaterThanOrEqual(larder.x / TILE)
    expect(box.max.x).toBeLessThanOrEqual((larder.x + larder.width) / TILE)
    expect(box.min.z).toBeGreaterThanOrEqual(larder.y / TILE)
    expect(box.max.z).toBeLessThanOrEqual((larder.y + larder.height) / TILE)
    for (const other of all.slice(i + 1))
      expect(box.intersectsBox(other)).toBe(false)
  }
})

it("has nothing on it in the classic game", () => {
  const { town: _, ...usual } = stocked({ food: 3, water: 3 })
  void _
  expect(seen(usual, "food")).toEqual([])
})
