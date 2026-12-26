import { expect, it } from "vitest"
import { BOX } from "@/src/sim/boxOnDesk"
import { CONFIG } from "@/src/sim/config"
import { lyingAt } from "@/src/sim/loose"
import { CHILD, childAt } from "@/src/sim/mothersBox"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { asSeen } from "@/src/sim/uproar"
import { hudOf } from "@/src/ui/hud"
import { toldOfMother, withBox } from "../sim/boxDay"
import {
  BY_PHONE,
  beside,
  isRinging,
  placed,
  playUntil,
  step,
} from "../sim/shoeDay"
import { PRESS } from "../sim/states"

const HALL = Object.values(world.guestRooms)[0].hallwayEntrance
const hudFor = (current: GameState) =>
  hudOf(world, { previous: current, current, alpha: 0 }, "ann", CONFIG)!

it("has the words of who has left the box come out of the phone", () => {
  const rings = playUntil(withBox({ ringsAt: 0 }, { ann: BY_PHONE }), isRinging)
  const { told, saying } = hudFor(step(rings, { ann: PRESS }))
  expect(told).toMatchObject({ line: "leftBox" })
  expect(told!.phone).toBeDefined()
  expect(saying).toMatchObject([{ line: "leftBox" }])
})

it("says what E does with the box at the desk, and marks that", () => {
  const start = withBox()
  expect(hudFor(start).tap).toEqual({ kind: "pickUp", thing: "box" })
  const taken = hudFor(step(start, { ann: PRESS }))
  expect(taken.tap).toEqual({ kind: "setOnDesk" })
  expect(taken.marks).toMatchObject([{ kind: "desk" }])
})

it("tells who can't see it that she lies on a floor, once they know of her", () => {
  const floor = { [BOX]: lyingAt(world.desk, CONFIG.mother.size) }
  const told = { ...toldOfMother({ ann: HALL }), keepsakes: floor }
  expect(hudFor(told).isMotherOnFloor).toBe(true)
  expect(hudFor(placed(told, world.desk)).isMotherOnFloor).toBe(false)
  expect(hudFor(toldOfMother({ ann: HALL })).isMotherOnFloor).toBe(false)
  const untold = { ...withBox({}, { ann: HALL }), keepsakes: floor }
  expect(hudFor(untold).isMotherOnFloor).toBe(false)
})

it("tells who can't see them that somebody waits for her, and what they say to who does", () => {
  const start = toldOfMother({ ann: HALL })
  const waiting = playUntil(start, ({ mother }) => mother?.says !== undefined)
  expect(hudFor(start).isMotherWaitedFor).toBe(false)
  expect(hudFor(waiting).isMotherWaitedFor).toBe(true)
  const at = childAt(world, waiting, CONFIG)!.place
  const hud = hudFor(asSeen(world, placed(waiting, beside(at)), CONFIG))
  expect(hud.isMotherWaitedFor).toBe(false)
  expect(hud.saying).toMatchObject([{ line: "cameForBox" }])
  expect(hud.tap).toEqual({ kind: "holdOnForBox" })
  expect(hud.marks).toMatchObject([{ kind: "guest", id: CHILD }])
})
