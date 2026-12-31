// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react"
import { afterEach, expect, it } from "vitest"
import { walkerOf } from "@/src/game/sim/spotter/seats"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import {
  SpotterApp,
  type SpotterPlaying,
} from "@/src/game/ui/spotter/SpotterApp"
import type { Fighter } from "@/src/outside/combat/sim/yard/state"
import { beginOut } from "../../sim/spotter/out"

/* What who flies is told of the walker, as it changes. */

afterEach(cleanup)
const begun = beginOut()
const id = walkerOf(begun)
const withWalker = (changes: Partial<Fighter>): SpotterState => {
  const { yard } = begun
  const fighters = { ...yard.fighters }
  fighters[id] = { ...fighters[id], ...changes }
  return { ...begun, yard: { ...yard, fighters } }
}

/** As the pilot has it. Returns what goes on to another state. */
const fly = (first: SpotterState) => {
  let now = first
  const listeners = new Set<(state: SpotterState) => void>()
  const playing = {
    yard: {
      playerId: begun.players[1].id,
      pictures: { latest: () => null, watch: () => () => {} },
    },
    now: () => now,
    watch(listener: (state: SpotterState) => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    ...{ controls: {}, setOff() {}, isHeld: () => false, say() {}, again() {} },
  } as unknown as SpotterPlaying
  render(<SpotterApp playing={playing} />)
  return (next: SpotterState) =>
    act(() => {
      now = next
      listeners.forEach((each) => each(next))
    })
}
const { hearts, gear } = begun.yard.fighters[id]
const most = gear!.hearts

it("shows the pilot the walker's hearts, also the blue ones", () => {
  fly(withWalker({ blue: { left: 1, most: 2 } }))
  expect(
    screen.getByRole("img", {
      name: `${hearts} of ${most} hearts, 1 of 2 blue`,
    }),
  ).toBeTruthy()
})

it("has it noticed at once when one is lost, red or blue, but not when one is back", () => {
  const goOn = fly(withWalker({ blue: { left: 1, most: 1 } }))
  const alerts = () => screen.queryAllByRole("alert")
  expect(alerts()).toHaveLength(0)
  goOn(withWalker({ blue: { left: 0, most: 1 } }))
  expect(alerts()).toHaveLength(1)
  const [first] = alerts()
  // Another time it is told anew.
  goOn(withWalker({ hearts: hearts - 1, blue: { left: 0, most: 1 } }))
  expect(alerts()).toHaveLength(1)
  expect(alerts()[0]).not.toBe(first)
  const [second] = alerts()
  goOn(withWalker({ blue: { left: 0, most: 1 } }))
  expect(alerts()[0]).toBe(second)
})

it("has a page for notes for as long as the door is locked", () => {
  const goOn = fly(begun)
  const notes = () => screen.queryByRole("region", { name: "Your notes" })
  expect(notes()).toBeTruthy()
  const { hunt } = begun
  goOn({ ...begun, hunt: { ...hunt, lock: { ...hunt.lock!, isOpen: true } } })
  expect(notes()).toBeNull()
})
