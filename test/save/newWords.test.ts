import { expect, it, vi } from "vitest"
import { readSaveCode, writeSaveCode } from "@/src/save/code"
import { readSave } from "@/src/save/format"
import { lengthened, shortened } from "@/src/save/pieces"
import { MINUTES_PER_DAY } from "@/src/sim/clock"
import type { LineId } from "@/src/sim/dialogue"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { at } from "../sim/saturday"
import OLD from "./old/4cba9f4d.json"

/*
 * The game as it may be one day: with one more event, and with a line that comes first in its
 * list, for all others to move.
 */
const { NEW_LINE, NEW_EVENT } = vi.hoisted(() => ({
  NEW_LINE: "saysWhatNobodyHasSaid",
  NEW_EVENT: "brand-new",
}))
vi.mock("@/src/sim/stories/lines", async (original) => {
  const { STORY_LINES, ...rest } =
    await original<typeof import("@/src/sim/stories/lines")>()
  const [line] = Object.values(STORY_LINES)
  return { ...rest, STORY_LINES: { [NEW_LINE]: line, ...STORY_LINES } }
})
vi.mock("@/src/sim/laterEvents", async (original) => {
  const { LATER_EVENTS, ...rest } =
    await original<typeof import("@/src/sim/laterEvents")>()
  const event = { ...LATER_EVENTS[0], id: NEW_EVENT }
  return { ...rest, LATER_EVENTS: [...LATER_EVENTS, event] }
})

it.each(OLD)("still opens an old code of $about", async ({ code, save }) => {
  const read = readSave(JSON.stringify(save))
  expect(read.ok).toBe(true)
  expect(await readSaveCode(code)).toStrictEqual(read)
})

it("takes a new line and a new event through a code unharmed", async () => {
  const game = createGame(innWorld, { seed: 1, players: ["ann"] })
  const says = { line: NEW_LINE as LineId, since: 1 }
  const due = [{ id: NEW_EVENT, at: 2 * MINUTES_PER_DAY + 600 }]
  const troubles = { ...game.troubles, day: 2, due, seen: [NEW_EVENT] }
  const state: GameState = {
    ...at({ ...game, troubles }, 2 * MINUTES_PER_DAY + 540),
    guests: game.guests.map((guest) => ({ ...guest, says })),
  }
  const code = await writeSaveCode(state)
  expect(await readSaveCode(code!)).toStrictEqual({ ok: true, state })
})

it("packs a field that it doesn't know as it is", () => {
  const field = '"nobodyKnowsIt":{"saysÿ":"notYetSaid"}'
  const save = `{"room":"lobby",${field},"alarm":1}`
  expect(shortened(save)).toContain('"nobodyKnowsIt":{"says')
  expect(JSON.parse(lengthened(shortened(save)))).toEqual(JSON.parse(save))
})
