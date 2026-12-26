import { expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { stateOf } from "@/src/sim/check"
import { minutesIntoDay, stepsIn, timeOf } from "@/src/sim/clock"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { roomAt } from "@/src/sim/world"
import { DAY_OPENED } from "./grownInn"
import { at, DAY, HOUR } from "./saturday"
import { floor, stairsUpIn, tallInn, tallState } from "./tallInn"

/* The end of a day in an inn with a floor above. */

it("puts everybody to bed at last, wherever they are, and has them get up the next day", () => {
  const [{ stairs, lower }] = stairsUpIn(tallInn)
  const { x, y, height } = stairs.steps
  const { hallwayEntrance } = tallInn.guestRooms[floor.guestRooms[0]]
  let state: GameState = {
    ...at(tallState, (DAY_OPENED + 1) * DAY + 2 * HOUR),
    players: [
      { id: "p1", place: hallwayEntrance },
      { id: "p2", place: { x: x + stairs.steps.width - 1, y: y + height / 2 } },
    ],
  }
  expect(roomAt(tallInn, state.players[1].place)).toBe(lower)
  const abed = new Set<string>()
  for (let i = 0; i < stepsIn(4 * HOUR, CONFIG); i += 1) {
    state = tick(innWorld, state, {})
    for (const { id, inBed } of state.players)
      if (inBed !== undefined) abed.add(id)
    if (
      abed.size === 2 &&
      state.players.every(({ inBed }) => inBed === undefined)
    )
      break
  }
  expect([...abed].toSorted()).toEqual(["p1", "p2"])
  expect(state.players.some(({ inBed }) => inBed !== undefined)).toBe(false)
  expect(minutesIntoDay(timeOf(state, CONFIG), CONFIG)).toBeLessThanOrEqual(
    6 * HOUR,
  )
  expect(stateOf(state, innWorld)).toBe(state)
})
