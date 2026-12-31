import { Group, type BufferGeometry, type Material } from "three"
import { inTown } from "@/src/game/sim/refuge/places"
import {
  THINGS,
  type RefugeState,
  type Thing,
} from "@/src/game/sim/refuge/state"
import { BOARDS } from "@/src/outside/town/render/refugeThings"
import type { Extra } from "@/src/outside/town/render/yardView"
import { REFUGE_TOWN } from "@/src/outside/town/sim/map/refuge"
import { TILE } from "@/src/outside/town/sim/place"
import { readyMesh } from "@/src/shared/render/readyMesh"
import { ball, block, join, post } from "@/src/shared/render/shapes"

/*
 * What lies on the shelf behind the diner's counter, from its north-west corner on: each thing has a
 * place of its own there, and as many of it lie there as they have.
 */

/** So many of each there is room for. */
export const MOST: Readonly<Record<Thing, number>> = {
  ...{ food: 12, bowl: 4, medicine: 6, battery: 4 },
  ...{ metal: 6, fuel: 4, wood: 9, treat: 6 },
}

const [LOW, MIDDLE, TOP] = BOARDS
/** The middle of the boards, from front to back. */
const DEEP = 0.27

const LABELS = [0xa8483a, 0xc9a24a, 0x5f7f62, 0x96705a, 0x4f7088] as const
const COVERS = [0x9c4038, 0x3f6a78, 0xb98a3c, 0x5c7048, 0x7a4a68] as const
const of = <T>(all: readonly T[], i: number) => all[i % all.length]
/** In rows of so many, one on top of the other. */
const stacked = (i: number, across: number) => [
  i % across,
  Math.floor(i / across),
]

const tin = (i: number) => {
  const [at, up] = stacked(i, 6)
  const spot = { x: 0.2 + at * 0.21, z: DEEP + (up ? 0.02 : 0) }
  const from = TOP + up * 0.21
  return [
    post(spot, 0.09, 0.09, from, 0.2, 0xb4b0a6),
    post(spot, 0.094, 0.094, from + 0.04, 0.12, of(LABELS, i * 3 + up)),
  ]
}
const bowl = (i: number) => {
  const spot = { x: 1.86 + i * 0.29, z: DEEP }
  return [
    post(spot, 0.07, 0.13, TOP, 0.12, 0xd8cdb4),
    post(spot, 0.11, 0.11, TOP + 0.1, 0.03, 0x8a4a28),
  ]
}
const medicine = (i: number) => {
  const [at, up] = stacked(i, 3)
  const [x, from] = [0.16 + at * 0.33, MIDDLE + up * 0.21]
  const front = { z: 0.41, depth: 0.02 }
  return [
    block({ x, z: 0.13, width: 0.28, depth: 0.28 }, from, 0.2, 0xe4ded0, 0.02),
    block(
      { ...front, x: x + 0.07, width: 0.14 },
      from + 0.08,
      0.045,
      0xc0392b,
      0,
    ),
    block(
      { ...front, x: x + 0.1175, width: 0.045 },
      from + 0.03,
      0.14,
      0xc0392b,
      0,
    ),
  ]
}
const battery = (i: number) => {
  const [at, up] = stacked(i, 2)
  const [x, from] = [1.24 + at * 0.41, MIDDLE + up * 0.23]
  return [
    block({ x, z: 0.12, width: 0.36, depth: 0.28 }, from, 0.17, 0x39424e, 0.02),
    block(
      { x, z: 0.12, width: 0.36, depth: 0.28 },
      ...([from + 0.13, 0.045, 0xd0a53a, 0.01] as const),
    ),
    ...[0.09, 0.27].map((by) =>
      post({ x: x + by, z: 0.26 }, 0.025, 0.025, from + 0.17, 0.03, 0xb4b0a6),
    ),
  ]
}
const treat = (i: number) => [
  block(
    { x: 2.14 + i * 0.12, z: 0.14, width: 0.1, depth: 0.27 },
    ...([MIDDLE, 0.32 + (i % 3) * 0.035, of(COVERS, i), 0.01] as const),
  ),
  block(
    { x: 2.135 + i * 0.12, z: 0.135, width: 0.11, depth: 0.28 },
    ...([MIDDLE + 0.06, 0.03, 0xd8c48a, 0] as const),
  ),
]
/** With its end to the front, in three rows, each in the gaps of the one below. */
const log = (i: number) => {
  const [row, at] = i < 4 ? [0, i] : i < 7 ? [1, i - 4] : [2, i - 7]
  const [x, up] = [0.23 + at * 0.21 + row * 0.105, LOW + 0.1 + row * 0.165]
  const lying = (radius: number, long: number, color: number) =>
    post({ x: 0, z: 0 }, radius, radius, -long / 2, long, color)
      .rotateX(Math.PI / 2)
      .translate(x, up, DEEP)
  return [lying(0.1, 0.36, 0x6a452c), lying(0.078, 0.38, 0xc99a62)]
}
const scrap = (i: number) => {
  const by = (i % 3) * 0.04
  const from = LOW + i * 0.065
  return [
    block(
      { x: 1.16 + by, z: 0.1 + by / 2, width: 0.6, depth: 0.3 },
      ...([from, 0.045, of([0x8f979c, 0x9a6242, 0x737c84], i), 0] as const),
    ),
    ball({ x: 1.24 + by, z: 0.34 }, from + 0.045, 0.02, 0xc4c8c8),
  ]
}
const can = (i: number) => {
  const x = 2.02 + i * 0.23
  return [
    block({ x, z: 0.1, width: 0.2, depth: 0.32 }, LOW, 0.34, 0xb23a28, 0.03),
    block(
      { x: x + 0.07, z: 0.16, width: 0.06, depth: 0.18 },
      ...([LOW + 0.36, 0.04, 0x7c2419, 0.01] as const),
    ),
    post({ x: x + 0.1, z: 0.36 }, 0.03, 0.03, LOW + 0.33, 0.07, 0xd8b04a),
  ]
}
const MAKES: Readonly<Record<Thing, (i: number) => readonly BufferGeometry[]>> =
  {
    ...{ food: tin, bowl, medicine, battery, treat },
    ...{ metal: scrap, fuel: can, wood: log },
  }

const SHELF = REFUGE_TOWN.things.find(({ kind }) => kind === "storeShelf")!

export const createStores = (material: Material) => {
  const group = new Group()
  const all = THINGS.map((thing) => {
    const most = MOST[thing]
    // One after another in the same shape, of which only the first ones are drawn
    const shape = join(
      Array.from({ length: most }, (_, i) => MAKES[thing](i)).flat(),
    )
    const mesh = readyMesh(shape, material, `stored ${thing}`, {
      ...{ casts: true, receives: true },
    })
    group.add(mesh)
    return {
      thing,
      most,
      shape,
      mesh,
      each: shape.getAttribute("position").count / most,
    }
  })
  return {
    group,
    show({ yard, refuge }: Pick<RefugeState, "yard" | "refuge">) {
      const { x, y } = inTown(yard.map, SHELF)
      group.position.set(x / TILE, 0, y / TILE)
      group.updateMatrixWorld(true)
      for (const { thing, most, shape, mesh, each } of all) {
        const many = Math.min(most, refuge.bag[thing])
        mesh.visible = many > 0
        shape.setDrawRange(0, many * each)
      }
    },
    dispose() {
      for (const { shape } of all) shape.dispose()
    },
  }
}

/** The same for the diner in which one is alone, where nothing else is drawn besides. */
export const createStoresExtra = (material: Material): Extra => {
  const stores = createStores(material)
  return {
    ...{ group: stores.group, dispose: stores.dispose },
    show: (state) => stores.show(state as RefugeState),
  }
}
