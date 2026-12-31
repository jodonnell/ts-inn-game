import { Box3, MeshLambertMaterial } from "three"
import { afterAll, expect, it } from "vitest"
import { createLockedDoor } from "@/src/game/render/spotter/lockedDoor"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { TILE } from "@/src/outside/town/sim/place"
import { beginOut } from "../sim/spotter/out"

/* The door of the diner is seen to be locked for as long as it is. */

const material = new MeshLambertMaterial()
const door = createLockedDoor(material)
afterAll(() => {
  door.dispose()
  material.dispose()
})
const out = beginOut()
const isShut = (state: SpotterState) => {
  door.show(state)
  return door.group.visible
}
const { hunt, refuge } = out

it("is shut until the code is right", () => {
  expect(isShut(out)).toBe(true)
  const lock = { ...hunt.lock!, isOpen: true }
  expect(isShut({ ...out, hunt: { ...hunt, lock } })).toBe(false)
})

it("stands open where nobody is locked out", () => {
  expect(isShut({ ...out, hunt: { ...hunt, lock: null } })).toBe(false)
  expect(isShut({ ...out, refuge: { ...refuge, phase: "evening" } })).toBe(
    false,
  )
})

it("fills the doorway", () => {
  door.show(out)
  const { min, max } = new Box3().setFromObject(door.group)
  const { x, y, width, height } = mapOf(out.yard.map).home.door
  expect(min.x).toBeCloseTo(x / TILE, 0)
  expect(max.x).toBeCloseTo((x + width) / TILE, 0)
  expect(max.z).toBeGreaterThan((y + height) / TILE)
  expect(min.z).toBeGreaterThan(y / TILE)
})
