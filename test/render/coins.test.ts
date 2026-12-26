import { afterAll, describe, expect, it } from "vitest"
import { Box3 } from "three"
import { COINS } from "@/src/render/coins"
import { TOPS } from "@/src/render/furniture"
import { createInnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/shared/render/space"
import { CONFIG } from "@/src/sim/config"
import type { Payment } from "@/src/sim/state"
import { quietInn as world } from "../quietInn"
import { gameWith, IN_LOBBY, IN_ROOM_1 } from "../ui/inn"
import { newShapesIn } from "./still"

const PAID = 1000
const payment: Payment = {
  ...{ guest: "gus", room: "room-1", amount: 80, fullPrice: 80 },
  ...{ stars: 4, reasons: [], paidAt: PAID },
}
const inn = createInnScene(world)
afterAll(() => inn.dispose())

const { lobby } = world.rooms
const desk = lobby.furniture.find(({ kind }) => kind === "desk")!
const from = toSpace(desk)
const to = toSpace({ x: desk.x + desk.width, y: desk.y + desk.height })

/** Shows it so many seconds after somebody has paid. */
const show = (
  seconds: number,
  { isCalm = false, place = IN_LOBBY, payments = [payment] } = {},
) => {
  const steps = seconds * CONFIG.stepsPerSecond
  const step = PAID + Math.floor(steps)
  const current = gameWith({ ann: { place } }, { step, guests: [], payments })
  const frame = { previous: current, current, alpha: steps - Math.floor(steps) }
  inn.show(frame, "ann", isCalm)
  inn.scene.updateMatrixWorld(true)
}
/** Where each coin is that is seen. */
const coins = () => {
  const boxes: Box3[] = []
  inn.scene.traverseVisible((object) => {
    if (object.name === "coin") boxes.push(new Box3().setFromObject(object))
  })
  return boxes
}
const times = Array.from({ length: 30 }, (_, i) => (i * COINS.seconds) / 30)

describe("the coins as somebody pays", () => {
  it("are nowhere before that, and gone soon after", () => {
    show(-1, { payments: [] })
    expect(coins()).toEqual([])
    show(0.5)
    expect(coins().length).toBeGreaterThan(2)
    show(COINS.seconds)
    expect(coins()).toEqual([])
  })

  it("hop over the desk, and never fall through it or beside it", () => {
    const heights = times.flatMap((seconds) => {
      show(seconds)
      return coins().map(({ min, max }) => {
        expect(min.y).toBeGreaterThan(TOPS.desk - 0.001)
        expect(min.x).toBeGreaterThan(from.x)
        expect(max.x).toBeLessThan(to.x)
        expect(min.z).toBeGreaterThan(from.z)
        expect(max.z).toBeLessThan(to.z)
        return min.y
      })
    })
    expect(Math.max(...heights)).toBeGreaterThan(TOPS.desk + 0.25)
  })

  it("lie clear of what stands on the desk", () => {
    show(COINS.seconds * 0.7)
    for (const box of coins()) {
      const { x, z } = box.getCenter(box.min.clone())
      for (const piece of lobby.scenery.onTop) {
        const at = toSpace(piece)
        expect(Math.hypot(at.x - x, at.z - z), piece.kind).toBeGreaterThan(0.2)
      }
    }
  })

  it("only lie there with reduced motion", () => {
    show(0.1, { isCalm: true })
    const early = coins()
    expect(early.length).toBeGreaterThan(2)
    show(0.8, { isCalm: true })
    expect(coins()).toEqual(early)
    for (const { min } of early) expect(min.y).toBeCloseTo(TOPS.desk, 2)
  })

  it("are seen from the lobby only", () => {
    show(0.5, { place: IN_ROOM_1 })
    expect(coins()).toEqual([])
  })

  it("come again for each payment, with no shape made for them", () => {
    show(-1, { payments: [] })
    const newShapes = newShapesIn(inn.scene)
    show(0.5)
    const once = coins()
    const later = { ...payment, guest: "eve", paidAt: PAID + 40 }
    show(2.5, { payments: [payment, later] })
    expect(coins()).toEqual(once)
    expect(newShapes()).toEqual([])
  })
})
