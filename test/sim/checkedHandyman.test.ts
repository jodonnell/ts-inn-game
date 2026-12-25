import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { readSave, writeSave } from "@/src/save/format"
import type { GameState } from "@/src/sim/state"
import { quietInn as innWorld } from "../quietInn"
import { game } from "./checkedGame"
import { at, DAY, HOUR } from "./saturday"

const today = CONFIG.maid.firstDay + 2
const now: GameState = { ...at(game, today * DAY + 12 * HOUR), players: [] }
const read = (handyman: unknown) =>
  stateOf(
    JSON.parse(
      JSON.stringify({ ...now, players: game.players, handyman }),
    ) as unknown,
    innWorld,
  )
const him = { hired: [today], random: 1, day: today }

describe("the handyman, in a state from outside", () => {
  it.each([
    ["never hired", undefined],
    ["hired", him],
    ["hired for tomorrow", { ...him, hired: [today + 1], day: today - 1 }],
    ["let go", { ...him, hired: [today - 1, today] }],
  ])("is taken: %s", (_, handyman) => {
    expect(read(handyman)?.handyman).toEqual(handyman)
  })

  it.each([
    ["nothing", null],
    ["without random numbers", { ...him, random: undefined }],
    ["before anybody could hire him", { ...him, hired: [today - 2] }],
    ["hired for later than tomorrow", { ...him, hired: [today + 2] }],
    ["hired and let go for one day", { ...him, hired: [today, today] }],
    ["on a day to come", { ...him, day: today + 1 }],
    ["with more than there is", { ...him, wife: "ann" }],
  ])("is refused: %s", (_, handyman) => {
    expect(read(handyman)).toBeNull()
  })

  it("is saved, and takes no room in a save before he is hired", () => {
    const hired = read(him)!
    expect(readSave(writeSave(hired))).toEqual({ ok: true, state: hired })
    expect(writeSave(read(undefined)!)).not.toContain("handyman")
  })
})
