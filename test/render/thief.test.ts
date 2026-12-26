import { afterAll, describe, expect, it } from "vitest"
import { Vector3 } from "three"
import { deedOf } from "@/src/render/doing"
import { createInnScene } from "@/src/render/innScene"
import { CONFIG } from "@/src/sim/config"
import { NO_LOOT, type Loot } from "@/src/sim/loot"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { guestIn, morning, ROOM } from "../sim/downstairs"
import { withGuest } from "../sim/states"
import { shownIn } from "../shared/render/looking"
import { still } from "./still"

const start = morning()
const { id } = guestIn(start)
const place = world.guestRooms[ROOM].hallwayEntrance
/** A thief in the hallway, with a player beside them. */
const thiefWith = (
  carries: Loot | undefined,
  change: Partial<Guest> = {},
): GameState => {
  const thief = { took: NO_LOOT, nextAt: 0, ...(carries && { carries }) }
  const goes = { plan: "goUp", doing: "toBed" } as const
  const state = withGuest(start, id, { ...goes, place, thief, ...change })
  return { ...state, players: [{ ...state.players[0], place }] }
}

describe("a thief in the picture", () => {
  const inn = createInnScene(world)
  afterAll(() => inn.dispose())
  const show = (state: GameState) => {
    inn.show(still(state), "ann")
    return inn.scene
  }
  const name = `taken by ${id}`

  it.each(["towel", "sheets", "mug"] as const)("has a %s in hand", (loot) => {
    const state = thiefWith(loot)
    const deed = deedOf(world, state, { kind: "guest", id }, CONFIG)
    expect(deed.holds).not.toBeNull()
    const scene = show(state)
    expect(shownIn(scene)).toContain(name)
    const [thing, guest] = [name, id].map((each) =>
      scene.getObjectByName(each)!.getWorldPosition(new Vector3()),
    )
    expect(thing.y).toBeGreaterThan(0.2)
    expect(thing.setY(0).distanceTo(guest.setY(0))).toBeLessThan(0.7)
  })

  it("has nothing in hand once it is in their room, until they leave with it", () => {
    expect(shownIn(show(thiefWith(undefined)))).not.toContain(name)
    const took = { ...NO_LOOT, sheets: 1 }
    const leaves = { plan: "leave", doing: undefined } as const
    const thief = { took, nextAt: 0 }
    expect(shownIn(show(thiefWith(undefined, { ...leaves, thief })))).toContain(
      name,
    )
  })
})
