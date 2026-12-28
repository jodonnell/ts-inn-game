import { Box3 } from "three"
import { afterAll, beforeAll, expect, it } from "vitest"
import { createInnScene, type InnScene } from "@/src/render/innScene"
import { createTrophyView } from "@/src/game/render/trophy"
import { innWorld } from "@/src/sim/rooms"
import { CONFIG } from "@/src/sim/config"
import { roomAt } from "@/src/sim/world"
import { TOPS } from "@/src/render/furniture"
import type { WholeState } from "@/src/game/sim/state"
import { begun, withTown } from "../sim/days"

const { unitsPerTile: TILE } = CONFIG
let inn: InnScene
beforeAll(() => {
  inn = createInnScene(
    ...([innWorld, CONFIG, undefined, undefined, undefined] as const),
    ...([undefined, undefined, [createTrophyView]] as const),
  )
})
afterAll(() => inn.dispose())

const shown = (state: WholeState) => {
  inn.show({ previous: state, current: state, alpha: 1 }, "ann")
  const trout = inn.scene.getObjectByName("trophy")!
  let isSeen = true
  for (let each: typeof trout | null = trout; each; each = each.parent)
    isSeen &&= each.visible
  return { trout, isSeen }
}
const withTrophy = () => {
  const state = begun()
  return withTown(state, { stock: { ...state.town!.stock, trophy: 1 } })
}

it("stands on the front desk once it was brought home, and not before", () => {
  expect(shown(begun()).isSeen).toBe(false)
  const { trout, isSeen } = shown(withTrophy())
  expect(isSeen).toBe(true)
  const { min, max } = new Box3().setFromObject(trout)
  const desk = innWorld.rooms[roomAt(innWorld, innWorld.desk)].furniture.find(
    ({ kind }) => kind === "desk",
  )!
  expect(min.x).toBeGreaterThan(desk.x / TILE)
  expect(max.x).toBeLessThan((desk.x + desk.width) / TILE)
  expect(min.y).toBeCloseTo(TOPS.desk, 1)
})

it("isn't there in the classic game", () => {
  const { town: _, ...usual } = withTrophy()
  void _
  expect(shown(usual).isSeen).toBe(false)
})
