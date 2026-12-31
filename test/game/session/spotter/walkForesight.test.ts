import { describe, expect, it } from "vitest"
import { spotterRules } from "@/src/game/session/spotter/rules"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { goOutThere } from "@/src/game/sim/spotter/trip"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"

const ME = "p2"
const atHome = spotterRules.begin({ seed: 5, players: ["p1", ME] })
const walks: PlayerInput = { ...NO_INPUT, moveX: 1 }
const ticked = (state: SpotterState, input: PlayerInput) =>
  spotterRules.tick(state, { [ME]: input })
const answer = (state: SpotterState, input: number) => ({
  ...{ state, used: { input, ahead: 0 } },
})

describe.each([
  ["at home", atHome],
  ["out there", goOutThere(atHome, ME)],
])("who has joined, %s", (_, begun) => {
  it("sees themselves walk at once", () => {
    const foresight = spotterRules.foresee(answer(begun, 0), ME)
    foresight.step({ input: walks, number: 1 })
    expect(foresight.seen(begun).yard.fighters[ME]).toEqual(
      ticked(begun, walks).yard.fighters[ME],
    )
  })

  it("goes on from each answer with what that hasn't used yet", () => {
    const foresight = spotterRules.foresee(answer(begun, 0), ME)
    for (const number of [1, 2, 3]) foresight.step({ input: walks, number })
    const first = ticked(begun, walks)
    foresight.receive(answer(first, 1))
    const last = ticked(ticked(first, walks), walks)
    expect(foresight.seen(first).yard.fighters[ME]).toEqual(
      last.yard.fighters[ME],
    )
  })
})

it("draws the friend as they came", () => {
  const foresight = spotterRules.foresee(answer(atHome, 0), ME)
  foresight.step({ input: walks, number: 1 })
  const { p1 } = atHome.yard.fighters
  const later = { ...p1, x: p1.x + 1000 }
  const came: SpotterState = {
    ...atHome,
    yard: { ...atHome.yard, fighters: { ...atHome.yard.fighters, p1: later } },
  }
  const { current } = foresight.frame(
    { previous: atHome, current: came, alpha: 0.5 },
    0.5,
  )
  expect(current.yard.fighters.p1.x).toBe(p1.x + 500)
})

it("lets over the network what one can answer in the diner, and nothing else", () => {
  for (const choice of ["go", "sleep", "wake", "give:medicine", "eat:bowl"])
    expect(spotterRules.isChoice(choice)).toBe(true)
  for (const choice of ["ask:others", "bye", "promise", "take 0"])
    expect(spotterRules.isChoice(choice)).toBe(true)
  for (const choice of ["", "win", "give:", "give:car", "eat:medicine"])
    expect(spotterRules.isChoice(choice)).toBe(false)
})

it("shows the drone where it starts from on a later trip, not on the way there", () => {
  const flies = goOutThere(atHome, "p1")
  const { drone } = flies.hunt
  const far = { ...drone, x: drone.x + 100_000, up: 600 }
  const before = { ...flies, hunt: { ...flies.hunt, drone: far } }
  const foresight = spotterRules.foresee(answer(before, 0), ME)
  // Then they are at home for a while, and walk there.
  foresight.receive(answer(atHome, 0))
  for (const number of [1, 2, 3]) foresight.step({ input: walks, number })
  const next = { ...flies, refuge: { ...flies.refuge, since: 9000 } }
  foresight.receive(answer(next, 3))
  expect(foresight.seen(next).hunt.drone).toEqual(drone)
  const { current } = foresight.frame(
    { previous: next, current: next, alpha: 0 },
    0,
  )
  expect(current.hunt.drone).toEqual(drone)
})
