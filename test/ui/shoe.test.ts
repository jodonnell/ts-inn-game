import { expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { hudOf } from "@/src/ui/hud"
import {
  beforeShoe,
  BY_WARDROBE,
  isRinging,
  playUntil,
  ROOM,
  step,
  toldOf,
} from "../sim/shoeDay"
import { PRESS } from "../sim/states"

const hudFor = (current: GameState) =>
  hudOf(world, { previous: current, current, alpha: 0 }, "ann", CONFIG)!
const room = world.guestRooms[ROOM].keySlot.label
const taken = step(playUntil(beforeShoe(), isRinging), { ann: PRESS })

it("has the words of who has left a shoe come out of the phone, with their old room", () => {
  const { told, saying } = hudFor(taken)
  expect(told).toMatchObject({ line: "leftShoe", about: { room } })
  expect(told!.phone).toBeDefined()
  expect(saying).toMatchObject([{ line: "leftShoe", about: { room } }])
})

it("says what E does at its wardrobe, and marks that", () => {
  const { tap, marks } = hudFor(toldOf(beforeShoe({ ann: BY_WARDROBE })))
  expect(tap).toEqual({ kind: "takeShoe" })
  expect(marks).toMatchObject([{ kind: "wardrobe", id: ROOM }])
})
