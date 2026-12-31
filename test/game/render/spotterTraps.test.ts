import { MeshLambertMaterial } from "three"
import { afterAll, expect, it } from "vitest"
import { createSpotterExtra } from "@/src/game/render/spotter/extra"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { beginOut } from "../sim/spotter/out"

/* Who walks into a trap has to see at once that it was that. */

const material = new MeshLambertMaterial()
const extra = createSpotterExtra("p1")(material)
afterAll(() => {
  extra.dispose()
  material.dispose()
})
const begun = beginOut()
// Its clues are painted by the page.
const out = { ...begun, hunt: { ...begun.hunt, lock: null } }
const { x, y } = out.yard.fighters.p1
/** Whether there is a flash around the one that shut so many seconds ago, or that lies open. */
const flashes = (seconds: number | null) => {
  const shut = seconds === null ? {} : { shut: out.step }
  const step = out.step + (seconds ?? 0) * STEPS_PER_SECOND
  const hunt = { ...out.hunt, traps: [{ x, y, ...shut }] }
  const state: SpotterState = { ...out, step, hunt }
  extra.show(state, 0.02, () => true)
  return extra.group.getObjectByName("trap flash")!.visible
}

it("flashes as it shuts, and only then", () => {
  expect(flashes(0.05)).toBe(true)
  expect(flashes(HUNT.traps.holds / STEPS_PER_SECOND)).toBe(false)
  expect(flashes(null)).toBe(false)
})
