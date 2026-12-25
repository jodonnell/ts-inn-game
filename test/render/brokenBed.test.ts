import { afterAll, describe, expect, it } from "vitest"
import { Box3 } from "three"
import { createInnScene } from "@/src/render/innScene"
import { SPARE_BED } from "@/src/render/spareBed"
import { toSpace } from "@/src/render/space"
import { bedOf } from "@/src/sim/beds"
import { CONFIG } from "@/src/sim/config"
import { startOfEvent } from "@/src/sim/eventStart"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { shownIn } from "./looking"

const inn = createInnScene(world)
afterAll(() => inn.dispose())
const players = ["ann"]
const night = startOfEvent(world, "broken-bed", { seed: 1, players })
let broken = night
while (!broken.brokenBed) broken = tick(world, broken, {})
const { spare, room } = broken.brokenBed!
const show = (state: GameState, at = spare) => {
  const current = {
    ...state,
    players: state.players.map((each) => ({ ...each, place: at })),
  }
  inn.show({ previous: current, current, alpha: 0 }, "ann")
  inn.scene.updateMatrixWorld(true)
  return shownIn(inn.scene)
}
const boxOf = (name: string) =>
  new Box3().setFromObject(inn.scene.getObjectByName(name)!, true)

describe("the spare bed", () => {
  it("is there only while a bed is broken, where it is", () => {
    expect(show(night)).not.toContain(SPARE_BED)
    expect(show(broken)).toContain(SPARE_BED)
    const box = boxOf(SPARE_BED)
    const { x, z } = toSpace(spare, 0, CONFIG)
    expect(box.containsPoint({ x, y: 0.4, z } as never)).toBe(true)
    expect(box.min.y).toBeGreaterThan(-0.05)
  })

  it("is gone once the guest takes the manager's", () => {
    const takes = { ...broken.brokenBed!, takes: true as const }
    expect(show({ ...broken, brokenBed: takes })).not.toContain(SPARE_BED)
  })
})

it("has the broken bed down at its foot until there is another", () => {
  const { guestDestination } = world.guestRooms[room]
  const name = `${bedOf(world, room)!.id}: with sleepers`
  show(night, guestDestination)
  const before = boxOf(name)
  show(broken, guestDestination)
  expect(boxOf(name).min.y).toBeLessThan(before.min.y - 0.1)
  show(night, guestDestination)
  expect(boxOf(name).min.y).toBeCloseTo(before.min.y)
})
