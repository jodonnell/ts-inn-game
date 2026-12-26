import { afterAll, expect, it } from "vitest"
import { deedOf } from "@/src/render/doing"
import { createInnScene } from "@/src/render/innScene"
import { createMoving } from "@/src/render/moving"
import { CONFIG } from "@/src/sim/config"
import { bedOf } from "@/src/sim/beds"
import { cleanersIn } from "@/src/sim/hiring"
import type { GameState } from "@/src/sim/state"
import { DAY_OPENED, grownInn, grownState, wing } from "../sim/grownInn"
import { shownIn } from "../shared/render/looking"
import { still } from "./still"

/* Who cleans a wing, as they are drawn: see sim/cleaners.ts. */

const [HER] = cleanersIn(CONFIG)
const [room] = wing.guestRooms
const bed = bedOf(grownInn, room)!
const place = grownInn.guestRooms[room].guestDestination
const { litter, bins, mud } = grownState
/** She makes the bed of a room, in which there is nothing else to do. */
const working: GameState = {
  ...{ ...grownState, litter, bins, mud },
  players: [{ id: "ann", place }],
  fixtures: { ...grownState.fixtures, [bed.id]: { done: false, work: 0 } },
  cleaners: {
    [HER]: {
      hired: [DAY_OPENED],
      here: { place, room, busy: { id: bed.id, steps: 1 } },
    },
  },
}
const who = { kind: "cleaner", id: HER } as const

it("is seen at work, with her face to it", () => {
  const deed = deedOf(grownInn, working, who, CONFIG)
  expect(deed.pose).toBe("makeBed")
  expect(deed.towards).not.toBeNull()
})

it("is drawn as fast as she walks by the rules", () => {
  const { speedOf } = createMoving({ world: grownInn }, CONFIG)
  const { speed } = CONFIG.cleaners[HER]
  expect(speedOf(who, { id: HER, place }, speed - 2)).toBe(speed)
})

const inn = createInnScene(grownInn)
afterAll(() => inn.dispose())

it("is in the picture where she is, and nowhere before she comes", () => {
  inn.show(still(working), "ann")
  expect(shownIn(inn.scene)).toContain(HER)
  inn.show(still({ ...working, cleaners: undefined }), "ann")
  expect(shownIn(inn.scene)).not.toContain(HER)
})
