import { describe, expect, it } from "vitest"
import { createInnScene } from "@/src/render/innScene"
import { KEY_COLORS, numberOf } from "@/src/render/keys"
import { CONFIG } from "@/src/sim/config"
import { grownInn, grownState, wing } from "../sim/grownInn"
import { isInSight, shownIn } from "../shared/render/looking"
import { spotOf } from "./shownInn"
import { still } from "./still"

/* The keys of a wing's rooms, on a rack of their own: see keyViews.ts. */

describe("the numbers and keys of all rooms", () => {
  const rooms = Object.values(grownInn.guestRooms)

  it("can be written, each figure of them", () => {
    for (const { keySlot } of rooms)
      expect(numberOf(keySlot.label, [0, 0, 0], 1, 0)).toHaveLength(
        keySlot.label.length,
      )
  })

  it("have a colour each", () => {
    expect(new Set(KEY_COLORS).size).toBeGreaterThanOrEqual(rooms.length)
  })
})

describe("the keys of a wing", () => {
  const { scene, show } = createInnScene(grownInn)
  const players = [{ id: "ann", place: grownInn.desk }]
  show(still({ ...grownState, players }), "ann")
  scene.updateMatrixWorld()

  it("hang in sight on a rack of their own, clear of each other", () => {
    const spots = wing.guestRooms.map((room) => spotOf(scene, `key of ${room}`))
    const { x: wall } = grownInn.guestRooms[wing.guestRooms[0]].keySlot
    for (const [i, spot] of spots.entries()) {
      expect(spot.x * CONFIG.unitsPerTile).toBeGreaterThan(wall)
      const isBoarded = wing.boardedUp.includes(wing.guestRooms[i])
      if (!isBoarded) expect(isInSight(scene, spot)).toBe(true)
      for (const other of spots.slice(i + 1))
        expect(Math.abs(spot.z - other.z)).toBeGreaterThan(0.5)
    }
  })

  it("have boards over those of the rooms that are boarded up", () => {
    const planks = shownIn(scene).filter((name) => name === "planks at a key")
    expect(planks).toHaveLength(wing.boardedUp.length)
  })
})
