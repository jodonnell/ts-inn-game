import { Box3, type Mesh } from "three"
import { afterAll, beforeAll, expect, it } from "vitest"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { createStoreShelvesView } from "@/src/game/render/storeShelves"
import type { WholeState } from "@/src/game/sim/state"
import { roomOfChest } from "@/src/outside/town/sim/chest"
import { CHEST, SHELVES } from "@/src/outside/town/sim/numbers"
import type { Pack } from "@/src/outside/town/sim/packing"
import { createInnScene, type InnScene } from "@/src/render/innScene"
import { CONFIG } from "@/src/sim/config"
import type { Project } from "@/src/sim/state"
import { innWorld } from "@/src/sim/rooms"
import { placeOf } from "@/src/sim/world"
import { begun, withAt, withTown } from "../sim/days"

/* The boards on the rack in the storeroom, as they are built, and what lies on them. */

const { unitsPerTile: TILE } = CONFIG
const CLOSET = "supply-closet"
const rack = innWorld.rooms[CLOSET].furniture.find(
  ({ kind }) => kind === "shelves",
)!
let inn: InnScene
beforeAll(() => {
  inn = createInnScene(
    ...([innWorld, CONFIG, undefined, undefined, undefined] as const),
    ...([undefined, undefined, [createStoreShelvesView]] as const),
  )
})
afterAll(() => inn.dispose())

const inCloset = withAt(
  begun(),
  placeOf(innWorld.rooms, { room: CLOSET, marker: "entrance" }),
)
/** With so many shelves, and the next one as it is, if there is another. */
const withShelves = (
  shelves: number,
  chest: Pack = [],
  { work = 0, paid }: Partial<Project> = {},
): WholeState => {
  const { shelves: _, ...others } = inCloset.projects!
  void _
  const next = { stage: shelves, work, ...(paid && { paid }) }
  return {
    ...withTown(inCloset, { chest, ...(shelves > 0 && { shelves }) }),
    projects:
      shelves < SHELVES.most ? { ...others, shelves: next } : { ...others },
  }
}

/** The boxes round all that is seen of this name. */
const seen = (state: WholeState, what: "board" | "things") => {
  inn.show({ previous: state, current: state, alpha: 1 }, "ann")
  const all: Mesh[] = []
  inn.scene.traverseVisible((each) => {
    if (each.name.startsWith(`${what} on the rack`)) all.push(each as Mesh)
  })
  return all.map((each) => new Box3().setFromObject(each))
}
const isOnRack = ({ min, max }: Box3) =>
  min.x >= rack.x / TILE &&
  max.x <= (rack.x + rack.width) / TILE &&
  min.z >= rack.y / TILE &&
  max.z <= (rack.y + rack.height) / TILE

it("has a board for each row of cells that its shelves have", () => {
  for (let shelves = 0; shelves <= SHELVES.most; shelves += 1) {
    const boards = seen(withShelves(shelves), "board")
    expect(boards).toHaveLength(shelves * SHELVES.rows)
    expect(boards.every(isOnRack)).toBe(true)
  }
})

it("has more of the next ones by the work on them", () => {
  const { workSteps } = TOWN_CONFIG.projects.shelves.stages[0]
  const long = [0, 0.5, 1].map((share) => {
    const work = Math.min(workSteps - 1, Math.floor(share * workSteps))
    const boards = seen(withShelves(0, [], { work, paid: true }), "board")
    return boards.reduce((sum, { min, max }) => sum + max.z - min.z, 0)
  })
  expect(long[0]).toBeGreaterThan(0)
  expect(long[1]).toBeGreaterThan(long[0])
  expect(long[2]).toBeGreaterThan(long[1])
})

it("has on each board what lies in its row, more by how full that is", () => {
  const { columns, rows } = roomOfChest(SHELVES.most)
  const row = (y: number, many: number): Pack =>
    Array.from({ length: many }, (_, x) => ({ what: "soap", x, y }))
  const things = (chest: Pack) =>
    seen(withShelves(SHELVES.most, chest), "things")
  // What is in the chest itself is seen in its window alone.
  expect(things(row(CHEST.rows - 1, columns))).toEqual([])
  const boards = seen(withShelves(SHELVES.most), "board")
  for (let y = CHEST.rows; y < rows; y += 1) {
    const [few] = things(row(y, 1))
    const [many] = things(row(y, columns))
    expect(isOnRack(many)).toBe(true)
    expect(many.max.z - many.min.z).toBeGreaterThan(few.max.z - few.min.z)
    // It stands on its board, and reaches no other.
    const over = boards.filter(({ max }) => max.y <= many.min.y + 0.001)
    const above = boards.filter(({ min }) => min.y >= many.max.y)
    expect(over.length + above.length).toBe(boards.length)
    expect(over.length).toBe(y - CHEST.rows + 1)
  }
  // Something larger is in both rows.
  const lies = { what: "blanket", x: 0, y: CHEST.rows, isTurned: true } as const
  expect(things([lies])).toHaveLength(2)
})

it("has nothing on it in the classic game", () => {
  const { town: _, projects: __, ...usual } = inCloset
  void [_, __]
  expect(seen(usual, "board")).toEqual([])
})
