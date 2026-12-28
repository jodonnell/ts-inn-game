import { Group, type BufferGeometry } from "three"
import type { WholeState } from "@/src/game/sim/state"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { food, tin } from "./larder"
import { roomOfChest } from "@/src/outside/town/sim/chest"
import { CHEST, SHELVES } from "@/src/outside/town/sim/numbers"
import { placeOf } from "@/src/outside/town/sim/packing"
import { changing } from "@/src/render/changing"
import { partOf, PARTS } from "@/src/render/projectParts"
import type { MoreView, Stage } from "@/src/render/stage"
import {
  ABREAST,
  boardOf,
  BOARDS_AT,
  placesOnBoard,
} from "@/src/render/storeShelves"
import { block, cover, varnished, type Area } from "@/src/shared/render/shapes"
import { pieceIn } from "./generator"

/*
 * The boards on the rack in the storeroom, one for each row of cells that they add to the chest,
 * and on each as much as lies in its row. What that is shows in the window of the chest.
 */

const [CARD, TAPE, PINE, SLATE] = [0xb08a5a, 0xd9c08f, 0x9b6b3c, 0x5d7480]

const carton = ({ x, z, width, depth }: Area) => [
  cover(
    block({ x, z, width, depth }, 0, 0.21, CARD, 0.006),
    ...(["plain", 0] as const),
  ),
  cover(
    block(
      { x: x - 0.002, z: z + 0.42 * depth, width: width + 0.004, depth: 0.05 },
      ...([0.05, 0.163, TAPE, 0] as const),
    ),
    ...(["plain", 0] as const),
  ),
]
const box = (area: Area) => [
  varnished(block(area, 0, 0.17, PINE, 0.01)),
  varnished(block(area, 0.17, 0.03, SLATE, 0.01)),
]
const tins = ({ x, z, width, depth }: Area) =>
  [0.27, 0.73].flatMap((along) =>
    tin({ x: x + 0.68 * width, z: z + along * depth }),
  )
const THINGS = [carton, box, tins, (area: Area) => [food(area)]] as const

/** How many cells of a row are taken. */
const takenIn = ({ town }: WholeState, y: number): number =>
  (town?.chest ?? [])
    .map(placeOf)
    .filter((each) => each.y <= y && y < each.y + each.height)
    .reduce((sum, { width }) => sum + width, 0)

/** How much of each board is there, from 0 to 1. */
const sharesOf = ({ town, projects }: WholeState): readonly number[] => {
  const { shelves = 0 } = town ?? {}
  const project = projects?.shelves
  const part = project ? partOf("shelves", project, TOWN_CONFIG) : 0
  const next = part > 0 ? ((part - 0.5) / PARTS) * SHELVES.rows : 0
  return BOARDS_AT.map((_, i) =>
    Math.max(0, Math.min(1, shelves * SHELVES.rows + next - i)),
  )
}

export const createStoreShelvesView = (stage: Stage): MoreView => {
  const group = new Group()
  const rack = pieceIn(stage, "shelves")
  if (!rack) return { mesh: group, show: () => {} }
  const { room, area } = rack
  const map = room
  const boards = BOARDS_AT.map((height, i) => ({
    ...{ height, y: CHEST.rows + i },
    showBoard: changing(stage, map, `board on the rack, ${i + 1}`, group),
    showThings: changing(stage, map, `things on the rack, ${i + 1}`, group),
  }))
  const places = placesOnBoard(area)
  /** The first of them stand where they are seen best. */
  const thingsOn = (i: number, many: number): BufferGeometry[] =>
    places
      .slice(0, many)
      .flatMap((place, k) => THINGS[(k + 3 * i) % THINGS.length](place))
      .map((shape) => shape.translate(0, BOARDS_AT[i] + 0.001, 0))
  return {
    mesh: group,
    show(state: WholeState, shown: readonly string[]) {
      group.visible = state.town !== undefined && shown.includes(room)
      if (!group.visible) return
      const shares = sharesOf(state)
      const { columns } = roomOfChest()
      boards.forEach(({ y, showBoard, showThings }, i) => {
        const share = shares[i]
        showBoard(share > 0 ? `${share}` : "", () => boardOf(area, i, share))
        const many = Math.ceil((ABREAST * takenIn(state, y)) / columns)
        showThings(many > 0 ? `${many}` : "", () => thingsOn(i, many))
      })
    },
  }
}
