import { expect, it } from "vitest"
import { spotterRules } from "@/src/game/session/spotter/rules"
import type { PilotInput } from "@/src/game/sim/spotter/input"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { goOutThere } from "@/src/game/sim/spotter/trip"
import { NO_INPUT } from "@/src/shared/sim/input"

const begun = goOutThere(
  spotterRules.begin({ seed: 5, players: ["p1", "p2"] }),
  "p1",
)
const flies: PilotInput = { ...NO_INPUT, moveX: 1, climbs: 1 }
const ticked = (state: SpotterState, input: PilotInput) =>
  spotterRules.tick(state, { p2: input })
const answer = (state: SpotterState, input: number) => ({
  state,
  used: { input, ahead: 0 },
})

it("shows who flies the drone at once where it goes", () => {
  const foresight = spotterRules.foresee(answer(begun, 0), "p2")
  foresight.step({ input: flies, number: 1 })
  expect(foresight.seen(begun).hunt.drone).toEqual(
    ticked(begun, flies).hunt.drone,
  )
})

it("goes on from each answer with what that hasn't used yet", () => {
  const foresight = spotterRules.foresee(answer(begun, 0), "p2")
  for (const number of [1, 2, 3]) foresight.step({ input: flies, number })
  const first = ticked(begun, flies)
  foresight.receive(answer(first, 1))
  const last = ticked(ticked(first, flies), flies)
  expect(foresight.seen(first).hunt.drone).toEqual(last.hunt.drone)
})

it("draws it between two steps, and all else as it came", () => {
  const foresight = spotterRules.foresee(answer(begun, 0), "p2")
  foresight.step({ input: flies, number: 1 })
  const came = { previous: begun, current: begun, alpha: 0.2 }
  const { x } = begun.hunt.drone
  const to = ticked(begun, flies).hunt.drone.x
  const { current, alpha } = foresight.frame(came, 0.5)
  expect(current.hunt.drone.x).toBeCloseTo((x + to) / 2)
  expect(current.yard).toBe(begun.yard)
  expect(alpha).toBe(0.2)
})
