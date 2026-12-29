import { expect, it } from "vitest"
import { beginSpotter } from "@/src/game/sim/spotter/begin"
import { stateOf } from "@/src/game/sim/spotter/check"
import { goOutThere } from "@/src/game/sim/spotter/trip"
import { tickSpotter } from "@/src/game/sim/spotter/tick"

const begun = beginSpotter({ seed: 5, players: ["p1", "p2"] })
const sent = (data: unknown): unknown => JSON.parse(JSON.stringify(data))

it("takes a round from another window as it is, from its start and later on", () => {
  expect(stateOf(sent(begun))).toEqual(sent(begun))
  let state = goOutThere(begun, "p1")
  expect(stateOf(sent(state))).toEqual(sent(state))
  for (let i = 0; i < 60; i += 1) state = tickSpotter(state, {})
  expect(stateOf(sent(state))).toEqual(sent(state))
})

it("takes nothing that no round could be", () => {
  const { hunt } = begun
  expect(stateOf(null)).toBeNull()
  expect(stateOf({ ...begun, hunt: undefined })).toBeNull()
  const { refuge } = begun
  expect(stateOf({ ...begun, refuge: undefined })).toBeNull()
  for (const wrong of [
    { day: -1 },
    { phase: "lost" },
    { bag: {} },
    { people: {} },
  ])
    expect(stateOf({ ...begun, refuge: { ...refuge, ...wrong } })).toBeNull()
  for (const own of [undefined, { p1: {} }, { p1: { ate: true, talk: 3 } }])
    expect(stateOf({ ...begun, own })).toBeNull()
  // Out there it is a night.
  const isOut = { ...refuge, phase: "out" }
  expect(stateOf({ ...begun, refuge: isOut })).toBeNull()
  expect(
    stateOf({ ...begun, hunt: { ...hunt, rang: { fridge: 3 } } }),
  ).toBeNull()
  expect(stateOf({ ...begun, yard: { ...begun.yard, foes: 3 } })).toBeNull()
  expect(stateOf({ ...begun, hunt: { ...hunt, known: { a: 3 } } })).toBeNull()
  expect(stateOf({ ...begun, hunt: { ...hunt, scent: [3] } })).toBeNull()
  // It has to be a town that changes.
  expect(stateOf({ ...begun, yard: { ...begun.yard, map: "old" } })).toBeNull()
})
