import { expect, it } from "vitest"
import type { GameState } from "@/src/sim/state"
import { shownIn } from "../shared/render/looking"
import { game, later, ON_RACK, room3, sceneOf, spotOf } from "./shownInn"
import { still } from "./still"

it("shows each of several keys in one hand, apart from the others", () => {
  const ANN = { kind: "player", id: "ann" } as const
  const rooms = ["room-1", "room-2", "room-3", "room-4", "room-5"]
  const holding = (held: readonly string[]): GameState =>
    game(
      { ann: room3 },
      {
        keys: {
          ...ON_RACK,
          ...Object.fromEntries(held.map((room) => [room, ANN])),
        },
      },
    )
  const spotsOf = (held: readonly string[]) => {
    const { scene, show } = sceneOf(holding(held))
    show(later(still(holding(held))), "ann")
    for (const room of held) expect(shownIn(scene)).toContain(`key of ${room}`)
    return held.map((room) => spotOf(scene, `key of ${room}`))
  }
  const [alone] = spotsOf(["room-4"])
  const all = spotsOf(rooms)
  // The first is held as any key is, and none is far from the hand.
  expect(all[0].distanceTo(alone)).toBeLessThan(0.01)
  all.forEach((spot, i) => {
    expect(spot.distanceTo(alone)).toBeLessThan(0.4)
    for (const other of all.slice(i + 1))
      expect(spot.distanceTo(other)).toBeGreaterThan(0.04)
  })
})
