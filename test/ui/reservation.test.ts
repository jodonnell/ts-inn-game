import { expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import { hudOf } from "@/src/ui/hud"
import { quietInn as world } from "../quietInn"
import { asked, RESERVED, reservedDay } from "../sim/reservedDay"

const NUMBER = world.guestRooms[RESERVED].keySlot.label
const toldIn = (state: GameState) =>
  hudOf(world, { previous: state, current: state, alpha: 1 }, "ann", CONFIG)
    ?.told

it("names the reserved room for who offers more, and in the answer to sell it", () => {
  const told = toldIn(asked(reservedDay()))
  expect(told).toMatchObject({ line: "bidsForRoom", about: { room: NUMBER } })
  expect(told!.other?.room).toBe(NUMBER)
})

it("names it for whoever has reserved it, and another in the answer that offers that", () => {
  const minute = CONFIG.troubles.reservation.comesAt - 1
  const taken = [RESERVED]
  const told = toldIn(asked(reservedDay({ minute, taken, sold: true })))
  expect(told!.about.room).toBe(NUMBER)
  expect(told!.other!.room).not.toBe(NUMBER)
})
