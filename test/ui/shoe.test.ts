import { expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import { OWNER, ownerAt } from "@/src/sim/shoe"
import type { GameState } from "@/src/sim/state"
import { asSeen } from "@/src/sim/uproar"
import { hudOf } from "@/src/ui/hud"
import {
  beforeShoe,
  beside,
  BY_WARDROBE,
  isRinging,
  placed,
  playUntil,
  ROOM,
  SHOE_DAY,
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

it("tells who can't see them that they wait out front, and what they say to who does", () => {
  const start = toldOf(beforeShoe({ ann: BY_WARDROBE }))
  const waiting = playUntil(start, ({ shoe }) => shoe?.says !== undefined)
  expect(hudFor(start).isShoeWaitedFor).toBe(false)
  expect(hudFor(waiting).isShoeWaitedFor).toBe(true)
  const at = ownerAt(world, waiting, CONFIG)!
  const hud = hudFor(asSeen(world, placed(waiting, beside(at)), CONFIG))
  expect(hud.isShoeWaitedFor).toBe(false)
  expect(hud.saying).toMatchObject([{ line: "cameForShoe" }])
  expect(hud.tap).toEqual({ kind: "askToWait" })
  expect(hud.marks).toMatchObject([{ kind: "guest", id: OWNER }])
})

it("has what they pay in the report on that day, and in no other", () => {
  const evening = beforeShoe()
  const [ann] = evening.players
  const reads = (inBed: number, rewards?: GameState["rewards"]) =>
    hudFor({
      ...{ ...evening, players: [{ ...ann, inBed, reads: 0 }] },
      ...(rewards && { rewards }),
    }).report!
  const rewards = [{ amount: 10, paidAt: evening.step }]
  expect(reads(SHOE_DAY, rewards).tips).toBe(10)
  expect(reads(SHOE_DAY + 1, rewards).tips).toBeUndefined()
  expect(reads(SHOE_DAY).tips).toBeUndefined()
})
