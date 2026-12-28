import { describe, expect, it } from "vitest"
import { AIR_TRIALS, airInTown } from "@/src/game/sim/airTryOut"
import { airIs } from "@/src/game/sim/air"
import { stateOf } from "@/src/game/sim/check"
import type { WholeState } from "@/src/game/sim/state"
import { isSurging, surgeNow } from "@/src/game/sim/surge"
import { isPowerOut } from "@/src/sim/power"
import { innWorld } from "@/src/sim/rooms"
import { after, until } from "./days"

/* Games that begin shortly before something happens to the air, to try it out. */

const HALF_A_MINUTE = 600
/** What there is to see in each of them within half a minute, that wasn't there as it began. */
const COMES: Readonly<
  Record<(typeof AIR_TRIALS)[number], (state: WholeState) => boolean>
> = {
  "town-bad-air": (state) => airIs(state) === "bad",
  "town-no-air": ({ town }) => town!.airing !== undefined,
  "town-surge": (state) => surgeNow(state).is === "warns",
}

describe.each([[["ann"]], [["ann", "ben"]]])("for %j", (players) => {
  it.each(AIR_TRIALS)("%s begins shortly before that", (event) => {
    const begins = airInTown(innWorld, { seed: 5, players, event })
    expect(stateOf(begins, innWorld)).not.toBeNull()
    expect(COMES[event](begins)).toBe(false)
    until(begins, COMES[event], {}, HALF_A_MINUTE)
  })
})

it("begins in the dark, with a can to do something about it", () => {
  const event = "town-bad-air"
  const begins = airInTown(innWorld, { seed: 5, players: ["ann"], event })
  expect(isPowerOut(after(begins, 1))).toBe(true)
  expect(begins.town!.stock.fuel).toBeGreaterThan(0)
})

it("begins before a surge with a filter for the mask, and with the lights on", () => {
  const event = "town-surge"
  const begins = airInTown(innWorld, { seed: 5, players: ["ann"], event })
  const surging = until(begins, isSurging, {}, 2 * HALF_A_MINUTE)
  expect(isPowerOut(surging)).toBe(false)
  expect(surging.town!.owns).toContain("filter")
})
