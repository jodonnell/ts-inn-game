import { Box3 } from "three"
import { afterAll, beforeAll, expect, it } from "vitest"
import { createGeneratorView } from "@/src/game/render/generator"
import { TANK } from "@/src/game/sim/generator"
import type { WholeState } from "@/src/game/sim/state"
import { createInnScene, type InnScene } from "@/src/render/innScene"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { placeOf } from "@/src/sim/world"
import { begun, withAt, withTown } from "../sim/days"

/* The cans on their pallet, and what the generator shows of what is in it. */

const { unitsPerTile: TILE } = CONFIG
let inn: InnScene
beforeAll(() => {
  inn = createInnScene(
    ...([innWorld, CONFIG, undefined, undefined, undefined] as const),
    ...([undefined, undefined, [createGeneratorView]] as const),
  )
})
afterAll(() => inn.dispose())

const inRoom = (room: string, tank: number, fuel = 0, littleFuel = 0) => {
  const place = placeOf(innWorld.rooms, { room, marker: "entrance" })
  const stock = { ...begun().town!.stock, fuel, littleFuel }
  return withAt(withTown(begun(), { tank, stock }), place)
}
/** The boxes round all that is seen with this in its name. */
const seen = (state: WholeState, name: string) => {
  inn.show({ previous: state, current: state, alpha: 1 }, "ann")
  const all: Box3[] = []
  inn.scene.traverseVisible((each) => {
    if (each.name.startsWith(name)) all.push(new Box3().setFromObject(each))
  })
  return all
}

it("has as many cans on the pallet as there are, as far as there is room", () => {
  const cans = (fuel: number) =>
    seen(inRoom("supply-closet", TANK.can, fuel), "can of fuel")
  expect(cans(0)).toEqual([])
  expect(cans(2)).toHaveLength(2)
  const all = cans(50)
  expect(all.length).toBeGreaterThan(2)
  const pallet = innWorld.rooms["supply-closet"].furniture.find(
    ({ kind }) => kind === "fuel",
  )!
  for (const [i, box] of all.entries()) {
    expect(box.min.x).toBeGreaterThanOrEqual(pallet.x / TILE)
    expect(box.max.x).toBeLessThanOrEqual((pallet.x + pallet.width) / TILE)
    expect(box.min.z).toBeGreaterThanOrEqual(pallet.y / TILE)
    expect(box.max.z).toBeLessThanOrEqual((pallet.y + pallet.height) / TILE)
    for (const other of all.slice(i + 1))
      expect(box.intersectsBox(other)).toBe(false)
  }
})

it("has the small ones after them, which are lower", () => {
  const cans = (fuel: number, little: number) =>
    seen(inRoom("supply-closet", TANK.can, fuel, little), "can of fuel")
  const highOf = ({ max, min }: Box3) => max.y - min.y
  const [large, small] = cans(1, 1)
  expect(highOf(small)).toBeLessThan(0.8 * highOf(large))
  expect(cans(0, 2).map(highOf)).toEqual([highOf(small), highOf(small)])
  expect(cans(50, 1)).toHaveLength(cans(50, 0).length)
})

it("has the fuel in the tube stand as high as the tank is full", () => {
  const high = (tank: number) => {
    const [fuel] = seen(inRoom("lean-to", tank), "fuel in the generator")
    return fuel ? fuel.max.y - fuel.min.y : 0
  }
  expect(high(TANK.holds)).toBeGreaterThan(0.4)
  expect(high(TANK.holds / 2)).toBeCloseTo(high(TANK.holds) / 2)
  expect(high(0)).toBe(0)
})

it("has its light on only while there is any", () => {
  const light = (tank: number) =>
    seen(inRoom("lean-to", tank), "light of the generator")
  expect(light(1)).toHaveLength(1)
  expect(light(0)).toEqual([])
})
