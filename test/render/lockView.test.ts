import { Box3, Vector3 } from "three"
import { describe, expect, it } from "vitest"
import { bathroomDoorOf } from "@/src/sim/lockedIn"
import { MARKS } from "@/src/sim/oldKeys"
import type { LockedIn } from "@/src/sim/state"
import { quietInn as world } from "../quietInn"
import { seenAt, shownIn } from "../shared/render/looking"
import { at, builtInn, find, game } from "./shownInn"
import { still } from "./still"

const ROOMS = Object.keys(world.guestRooms)
const lockIn = (room: string, mark: LockedIn["mark"]): LockedIn => ({
  ...{ guest: "gus", door: bathroomDoorOf(world, room)!.id },
  ...{ since: 0, mark },
})
const inside = (room: string) => at(room, 9, 7)

describe("the mark on the lock of a bathroom that a guest can't get out of", () => {
  it.each(ROOMS)("is seen from the room: %s", (room) => {
    const { scene, show } = builtInn()
    for (const mark of MARKS) {
      const lockedIn = lockIn(room, mark)
      show(still(game({ ann: inside(room) }, { lockedIn })), "ann")
      scene.updateMatrixWorld()
      const shown = shownIn(scene).filter((name) => name.startsWith("lock "))
      expect(shown).toEqual([`lock ${lockedIn.door} ${mark}`])
      const middle = new Box3()
        .setFromObject(find(scene, shown[0]))
        .getCenter(new Vector3())
      expect(seenAt(scene, middle)).toBe(shown[0])
    }
  })

  it("isn't there while nobody is", () => {
    const { scene, show } = builtInn()
    show(still(game({ ann: inside(ROOMS[0]) })), "ann")
    expect(shownIn(scene).filter((name) => name.startsWith("lock "))).toEqual(
      [],
    )
  })
})
