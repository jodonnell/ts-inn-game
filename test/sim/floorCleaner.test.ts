import { expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { isFullyClean } from "@/src/sim/faults"
import { cleanersForHire, cleanersIn } from "@/src/sim/hiring"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { findRoom, suiteOf } from "@/src/sim/world"
import { DAY_OPENED, grownInn, grownState, wing } from "./grownInn"
import { at, DAY, minutesOf, QUIET_DAYS } from "./saturday"
import { floor, tallInn, tallState } from "./tallInn"

/* The floor above has somebody of its own who cleans it, as every wing has: see cleaners.ts. */

const WHO = cleanersIn(CONFIG).find((id) => id === floor.cleaner)!
const { comes, goes } = CONFIG.cleaners[WHO]

it("can be hired once there is that floor", () => {
  expect(WHO).not.toBe(wing.cleaner)
  expect(
    cleanersForHire(grownInn, grownState, DAY_OPENED, CONFIG),
  ).not.toContain(WHO)
  expect(cleanersForHire(tallInn, tallState, DAY_OPENED, CONFIG)).toContain(WHO)
})

it("comes up the stairs, does its rooms one by one and no others, and leaves", () => {
  const start: GameState = {
    ...tallState,
    maid: { ...tallState.maid, day: DAY_OPENED },
    cleaners: { [WHO]: { hired: [DAY_OPENED] } },
  }
  const today = DAY_OPENED * DAY
  let state = at(start, today + comes - 5)
  const seenIn = new Set<string>()
  while (minutesOf(state) < today + goes + 120) {
    state = tick(innWorld, state, {}, QUIET_DAYS)
    const here = state.cleaners?.[WHO]?.here
    if (here) seenIn.add(findRoom(tallInn, here.place)!)
  }
  expect(stateOf(state, innWorld)).toBe(state)
  const suites = [
    ...new Set([...seenIn].flatMap((room) => suiteOf(tallInn, room) ?? [])),
  ]
  const isTheirs = (room: string) =>
    floor.guestRooms.includes(room) && !floor.boardedUp.includes(room)
  expect(suites.filter((room) => !isTheirs(room))).toEqual([])
  // The rooms are filthy as they open, so the last may take until the next day.
  expect(suites.length).toBeGreaterThan(1)
  for (const room of suites.slice(0, -1))
    expect(isFullyClean(tallInn, state, room)).toBe(true)
  expect(state.cleaners?.[WHO]?.here).toBeUndefined()
})
