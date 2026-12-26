import { expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { drawTimes } from "@/src/sim/arrivals"
import { stateOf } from "@/src/sim/check"
import { dayOf, timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { tallInn, tallState } from "./tallInn"

const { later } = CONFIG.arrivals

it("can save a day on which a guest comes for every room, and as many more as ever do", () => {
  const most = Object.keys(tallInn.guestRooms).length + later.extra.to - 1
  const day = dayOf(timeOf(tallState, CONFIG), CONFIG)
  const { due } = drawTimes(day, most, later, 7)
  const inFor = (due: readonly number[]) => ({
    ...tallState,
    arrivals: { ...tallState.arrivals, day, due },
  })
  expect(stateOf(inFor(due), innWorld)).not.toBeNull()
  // Also once most of them have come
  expect(readSave(writeSave(inFor(due.slice(-2)))).ok).toBe(true)
  expect(stateOf(inFor([due[0], due[0]]), innWorld)).toBeNull()
})
