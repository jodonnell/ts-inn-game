import { afterAll, expect, it } from "vitest"
import { Box3, type Object3D } from "three"
import { createInnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/shared/render/space"
import { CONFIG } from "@/src/sim/config"
import { createGame, type GameState } from "@/src/sim/state"
import { bellAreaOf } from "@/src/sim/stuckBell"
import { middleOf } from "@/src/sim/world"
import { quietInn as inn } from "../quietInn"
import { still } from "./still"

const base = createGame(inn, { seed: 1, players: ["ann"] })
const { every } = CONFIG.stuckBell.rings
const ringing: GameState = {
  ...{ ...base, playFrom: 0, step: 1000, guests: [], mud: [] },
  players: [{ id: "ann", place: inn.desk }],
  bell: { since: 1000 },
}
const built = createInnScene(inn)
afterAll(() => built.dispose())
const seenIn = (state: GameState) => {
  built.show(still(state), "ann")
  built.scene.updateMatrixWorld()
  const found: Object3D[] = []
  built.scene.traverseVisible((each) => {
    if (each.name === "ringing") found.push(each)
  })
  return found.map((each) => new Box3().setFromObject(each))
}

it("shows the bell of the desk ring while it is stuck, at each ding", () => {
  const [rays, ...others] = seenIn(ringing)
  expect(others).toEqual([])
  const { x, z } = toSpace(middleOf(bellAreaOf(inn)!))
  expect(rays.min.x).toBeLessThan(x)
  expect(rays.max.x).toBeGreaterThan(x)
  expect(Math.abs((rays.min.z + rays.max.z) / 2 - z)).toBeLessThan(0.3)
  expect(rays.min.y).toBeGreaterThan(0.7)
  const between = { ...ringing, step: 1000 + every - 5 }
  expect(seenIn(between)).toEqual([])
  expect(seenIn({ ...ringing, step: 1000 + every })).toHaveLength(1)
  expect(seenIn({ ...ringing, bell: null })).toEqual([])
})

it("shows nothing of it once somebody holds it", () => {
  const held = { ...ringing, bell: { since: 1000, work: 7 } }
  const holds = [{ id: "ann", place: inn.desk, workIn: 0 }]
  expect(seenIn({ ...held, players: holds })).toEqual([])
})
