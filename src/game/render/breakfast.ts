import { Group, type BufferGeometry } from "three"
import type { WholeState } from "@/src/game/sim/state"
import { breakfastTable } from "@/src/game/sim/breakfast"
import { areaOf } from "@/src/render/areas"
import type { Burdened } from "@/src/render/crowd"
import { TOPS } from "@/src/render/furniture"
import type { MoreView, Stage } from "@/src/render/stage"
import { ball, block, glazed, join, spindle } from "@/src/shared/render/shapes"
import { roomAt } from "@/src/sim/world"
import { food, tin } from "./larder"

/* The breakfast for everybody: on its way there, on the table in the lobby, and its dishes. */

type At = Readonly<{ x: number; z: number }>

const [CHINA, BEANS, CRACKER, CRUST] = [0xf1ece0, 0xb5532c, 0xd9b777, 0xc98a45]

const plate = (at: At, up = 0) =>
  glazed(
    spindle(
      at,
      [
        [0, up + 0.006],
        [0.075, up + 0.006],
        [0.125, up + 0.026],
        [0.12, up + 0.03],
        [0, up + 0.014],
      ],
      ...([CHINA, 18] as const),
    ),
  )
const beans = (at: At, many: number) =>
  ball(at, 0.012, 0.07 * Math.sqrt(many), BEANS, 0.35)
const cracker = ({ x, z }: At) =>
  block(
    { x: x - 0.045, z: z - 0.045, width: 0.09, depth: 0.09 },
    ...([0.016, 0.016, CRACKER] as const),
  )
const mug = (at: At) =>
  glazed(
    spindle(
      at,
      [
        [0.036, 0],
        [0.042, 0.085],
        [0.034, 0.085],
        [0.03, 0.03],
        [0, 0.03],
      ],
      ...([0x7f9aa6, 12] as const),
    ),
  )
const loaf = ({ x, z }: At) =>
  ball({ x: 0, z: 0 }, 0.0, 0.095, CRUST, 0.85)
    .scale(2, 1, 1)
    .translate(x, 0, z)

/** Before the settee, and at both ends: from the middle of the table, in tiles. */
const PLACES: readonly At[] = [
  ...[-0.55, 0.05, 0.62].map((x) => ({ x, z: -0.3 })),
  ...[-0.76, 0.78].map((x) => ({ x, z: 0.26 })),
]
const beside = ({ x, z }: At) => ({ x: x + 0.15, z: z - 0.08 })

const thin = () =>
  join([
    ...PLACES.flatMap((at) => [plate(at), cracker(at)]),
    ...tin({ x: 0, z: 0.2 }),
  ])
const proper = () =>
  join([
    ...PLACES.flatMap((at) => [plate(at), beans(at, 1), mug(beside(at))]),
    loaf({ x: -0.25, z: 0.2 }),
    ...[0.1, 0.24, 0.38].flatMap((x) => tin({ x, z: 0.24 })),
  ])
const dishes = () =>
  join([
    ...[0, 1, 2].map((i) => plate({ x: -0.5, z: 0 }, 0.022 * i)),
    ...[
      { x: 0.1, z: 0.18 },
      { x: 0.7, z: -0.28 },
    ].flatMap((at) => [plate(at), beans(at, 0.12)]),
    ...[
      { x: -0.12, z: -0.2 },
      { x: 0.3, z: -0.32 },
    ].map(mug),
  ])

/** A box in both hands: its middle is where a tray would be. */
const BOX = { x: -0.2, z: -0.14, width: 0.4, depth: 0.28 }

export const createBreakfastView = ({
  world,
  config,
  meshOf,
}: Stage): MoreView => {
  const group = new Group()
  const table = breakfastTable(world)
  const onTable = (shape: BufferGeometry, name: string) => {
    const mesh = meshOf(shape, name)
    if (table) {
      const { x, z, width, depth } = areaOf(table, config)
      mesh.position.set(x + width / 2, TOPS.table, z + depth / 2)
    }
    group.add(mesh)
    return mesh
  }
  const all = {
    thin: onTable(thin(), "breakfast, thin"),
    proper: onTable(proper(), "breakfast, proper"),
    dishes: onTable(dishes(), "dishes of breakfast"),
  }
  const box = meshOf(food(BOX), "box of breakfast")
  box.castShadow = false
  group.add(box)
  const lobby = roomAt(world, world.desk)
  return {
    mesh: group,
    show({ town }: WholeState, shown, _, trayOf) {
      const { set, isOver, carries } = town?.breakfast ?? {}
      const isSeen = table !== undefined && shown.includes(lobby)
      const is = town?.dishes ? "dishes" : isOver ? undefined : set?.how
      for (const [what, mesh] of Object.entries(all))
        mesh.visible = isSeen && what === is
      const held =
        carries === undefined ? null : trayOf({ kind: "player", id: carries })
      box.visible = held !== null
      if (!held) return
      box.position.copy(held.at)
      box.rotation.y = held.heading
    },
  }
}

const known = new WeakMap<WholeState, WholeState>()

/** The state in which whoever brings the box has both hands full, as they are drawn. */
export const withBurdens = (state: WholeState): WholeState => {
  const { carries } = state.town?.breakfast ?? {}
  if (carries === undefined) return state
  const before = known.get(state)
  if (before) return before
  const is: WholeState & Burdened = { ...state, burdened: [carries] }
  known.set(state, is)
  return is
}
