import { expect, it } from "vitest"
import { stateIn } from "@/src/net/messages"
import { readSaveCode, writeSaveCode } from "@/src/save/code"
import { readSave, writeSave } from "@/src/save/format"
import type { GameState } from "@/src/sim/state"
import { middleOf, type Rect } from "@/src/sim/world"
import { stairsUpIn, tallInn, tallState } from "../sim/tallInn"
import { DAY_OPENED, grownState, innWithWing } from "../sim/grownInn"

/** An inn that has grown is saved with all of it, and goes to a friend's window whole. */

/** On steps that go up to the left, by how far up. */
const partUp = (steps: Rect, share: number) => ({
  x: Math.round(steps.x + (1 - share) * steps.width),
  y: middleOf(steps).y,
})
const [{ stairs, upper }] = stairsUpIn(tallInn)
const down = tallInn.rooms[upper].stairs!.find(({ leads }) => leads === "down")!
/** With a player on each half of the stairs, one of them on either floor */
const ON_STAIRS: GameState = {
  ...tallState,
  players: [
    { id: "p1", place: partUp(stairs.steps, 0.4) },
    { id: "p2", place: partUp(down.steps, 0.6) },
  ],
}
const BUILDING = innWithWing(DAY_OPENED - 1, DAY_OPENED)

const STATES = [BUILDING, grownState, tallState, ON_STAIRS]

it("saves and loads an inn with a wing being built, with one open, and with a floor", () => {
  for (const state of STATES)
    expect(readSave(writeSave(state))).toStrictEqual({ ok: true, state })
})

it("does so as a code to write down", async () => {
  for (const state of [grownState, ON_STAIRS]) {
    const code = await writeSaveCode(state)
    expect(await readSaveCode(code!)).toStrictEqual({ ok: true, state })
  }
})

it("goes through to a friend's window", () => {
  for (const state of STATES) {
    const message = { kind: "state", state, used: { input: 0, ahead: 0 } }
    expect(stateIn(message)?.state).toStrictEqual(state)
  }
})
