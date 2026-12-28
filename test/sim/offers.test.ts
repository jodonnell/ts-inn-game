import { describe, expect, it } from "vitest"
import { fullPriceOf, billOf } from "@/src/sim/checkingOut"
import { DIALOGUE, type LineId } from "@/src/sim/dialogue"
import { OFFERED, type OfferId } from "@/src/sim/offers"
import type { Guest } from "@/src/sim/state"
import { startTalk } from "@/src/sim/talking"
import {
  annHas,
  asked,
  asking,
  below,
  config,
  gameOf,
  pick,
  run,
} from "./talkingWithGus"

/* What somebody has for a room, if that is anything but the usual. */

const IN_KIND = OFFERED.filter((each) => each !== "money")
const who = (
  offers: OfferId | undefined,
  more: Partial<Guest> = {},
): Guest => ({
  ...{ ...asking, ...more },
  ...(offers && { offers }),
})
const lineOf = (guest: Guest, keys = {}): LineId | undefined => {
  const state = gameOf({ ann: below }, { guests: [guest], ...keys })
  return startTalk(state, "ann", guest.id, state.step, config).players[0].talk
    ?.line
}

describe("somebody who offers something for a room", () => {
  it("says so whenever they ask, and can be told yes or no", () => {
    const lines = OFFERED.map((offers) => lineOf(who(offers))!)
    expect(new Set(lines).size).toBe(OFFERED.length)
    for (const [i, line] of lines.entries()) {
      const again = lineOf(who(OFFERED[i], { answer: "none" }))
      expect(again).toBe(line)
      const answers = DIALOGUE[line].choices.map(({ id }) => id)
      expect(answers).toContain("weHaveRoom")
      expect(answers).toContain("noRoomTonight")
    }
    expect(lines).not.toContain(lineOf(who(undefined)))
  })

  it("only goes away after a no", () => {
    const line = lineOf(who("work"))!
    const talk = { guest: asking.id, line, since: 0 }
    const state = gameOf(
      {},
      {
        guests: [who("work")],
        players: [{ id: "ann", place: below, talk }],
        step: asked(line, 0),
      },
    )
    const next = run(state, { ann: pick("noRoomTonight") })
    expect(["turnedAway", "turnedAwayFull"]).toContain(
      next.players[0].talk?.line,
    )
  })

  it("says what becomes of that as they get a key", () => {
    const [room] = Object.keys(gameOf({}).keys)
    const keys = { keys: { ...gameOf({}).keys, [room]: annHas } }
    const lines = IN_KIND.map((offers) =>
      lineOf(who(offers, { answer: "given" }), keys),
    )
    expect(new Set(lines).size).toBe(IN_KIND.length)
    expect(lines).not.toContain("assigned")
    expect(lineOf(who("money", { answer: "given" }), keys)).toBe("assigned")
  })

  it("pays no money for the nights, but for all else", () => {
    const stays = {
      ...{ room: Object.keys(config.roomPrices)[0] },
      ...{ cameOn: 1, checksOut: 3, plan: "checkOut" as const },
    }
    const usual = fullPriceOf(who(undefined, stays), config)
    expect(usual).toBeGreaterThan(0)
    expect(fullPriceOf(who("money", stays), config)).toBe(usual)
    for (const offers of IN_KIND) {
      const guest = who(offers, stays)
      expect(fullPriceOf(guest, config)).toBe(0)
      expect(lineOf(guest)).toBe("checksOutEven")
      const given = { ...guest, adds: 15 }
      expect(fullPriceOf(given, config)).toBe(15)
      expect(billOf(given, config)).toBeGreaterThan(0)
      expect(lineOf(given)).toBe("checksOut")
    }
  })
})
