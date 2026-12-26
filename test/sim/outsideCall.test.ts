import { expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { stepOutsideCall } from "@/src/sim/outsideCall"
import { lateEvening } from "./bobDay"

/*
 * Somebody who isn't in the inn and rings the desk: see outsideCall.ts.
 */

it("says nothing of calls that were missed while none was, for saves to read back the same", () => {
  const state = lateEvening()
  const caller = { id: "somebody", ...CONFIG.bob.calls }
  const ringing = { ringsAt: 1e6, missed: undefined }
  const { call } = stepOutsideCall(caller, ringing, state, state, CONFIG)
  expect(call).toStrictEqual({ ringsAt: 1e6 })
})
