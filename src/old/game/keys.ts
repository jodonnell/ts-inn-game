import {
  getFixtureInteractionPoint,
  isWithinInteractionRange,
} from "@/src/old/game/fixtureInteraction"
import type { RoomState } from "@/src/old/game/roomState"

export const KEY_RACK = {
  mapKey: "hallway",
  slots: [
    { roomId: "room-1", label: "1", x: 544, y: 176, width: 16, height: 16 },
    { roomId: "room-2", label: "2", x: 584, y: 176, width: 16, height: 16 },
  ],
} as const

export const findKeyRackSlot = (state: RoomState, x: number, y: number) => {
  if (state.activeMapKey !== KEY_RACK.mapKey) return null
  return (
    KEY_RACK.slots
      .filter((slot) =>
        isWithinInteractionRange(x, y, getFixtureInteractionPoint(slot)),
      )
      .sort(
        (a, b) =>
          Math.hypot(a.x + a.width / 2 - x, a.y + a.height / 2 - y) -
          Math.hypot(b.x + b.width / 2 - x, b.y + b.height / 2 - y),
      )[0] ?? null
  )
}
