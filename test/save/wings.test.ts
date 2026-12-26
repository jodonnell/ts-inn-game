import { expect, it } from "vitest"
import { stateIn } from "@/src/net/messages"
import { readSaveCode, writeSaveCode } from "@/src/save/code"
import { readSave, writeSave } from "@/src/save/format"
import { DAY_OPENED, grownState, innWithWing } from "../sim/grownInn"

/** An inn that has grown is saved with all of it, and goes to a friend's window whole. */

const BUILDING = innWithWing(DAY_OPENED - 1, DAY_OPENED)

it("saves and loads an inn with a wing being built, and with one open", () => {
  for (const state of [BUILDING, grownState])
    expect(readSave(writeSave(state))).toStrictEqual({ ok: true, state })
})

it("does so as a code to write down", async () => {
  const code = await writeSaveCode(grownState)
  expect(await readSaveCode(code!)).toStrictEqual({
    ...{ ok: true, state: grownState },
  })
})

it("goes through to a friend's window", () => {
  for (const state of [BUILDING, grownState]) {
    const message = { kind: "state", state, used: { input: 0, ahead: 0 } }
    expect(stateIn(message)?.state).toStrictEqual(state)
  }
})
