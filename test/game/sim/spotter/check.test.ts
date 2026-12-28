import { expect, it } from "vitest"
import { beginSpotter } from "@/src/game/sim/spotter/begin"
import { stateOf } from "@/src/game/sim/spotter/check"
import { tickSpotter } from "@/src/game/sim/spotter/tick"

const begun = beginSpotter({ seed: 5, players: ["p1", "p2"] })
const sent = (data: unknown): unknown => JSON.parse(JSON.stringify(data))

it("takes a round from another window as it is, from its start and later on", () => {
  expect(stateOf(sent(begun))).toEqual(sent(begun))
  let state = begun
  for (let i = 0; i < 60; i += 1) state = tickSpotter(state, {})
  expect(stateOf(sent(state))).toEqual(sent(state))
})

it("takes nothing that no round could be", () => {
  const { hunt } = begun
  expect(stateOf(null)).toBeNull()
  expect(stateOf({ ...begun, hunt: undefined })).toBeNull()
  expect(stateOf({ ...begun, hunt: { ...hunt, layout: 99 } })).toBeNull()
  expect(stateOf({ ...begun, yard: { ...begun.yard, foes: 3 } })).toBeNull()
})
