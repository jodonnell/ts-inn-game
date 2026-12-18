import { describe, expect, it } from "vitest"
import { createGameText } from "@/src/old/game/localization"
import { CONFIG } from "@/src/sim/config"
import { DIALOGUE, type LineId } from "@/src/sim/dialogue"
import { createWords, LOCALES } from "@/src/ui/words"

const lineIds = Object.keys(DIALOGUE) as LineId[]
const choiceIds = Object.values(DIALOGUE).flatMap(({ choices }) =>
  choices.map(({ id }) => id),
)

describe.each(LOCALES)("the words in %s", (locale) => {
  const words = createWords(locale)

  it("cover every line and choice, each with its own", () => {
    const all = [...lineIds.map(words.line), ...choiceIds.map(words.choice)]
    expect(all).toHaveLength(8)
    expect(new Set(all).size).toBe(8)
    // A missing one would show its key.
    for (const text of all) expect(text).toMatch(/^\S+ .+[.?]$/)
  })

  it("name the price of a room", () => {
    expect(words.line("assigned")).toContain(` ${CONFIG.roomPrice} `)
  })

  // This goes when the old game does (5.1).
  it("are the old game's", () => {
    const old = createGameText(locale)
    const oldDialog = (dialogKey: string) =>
      old.npcDialog({ id: "guest", dialogKey })
    const asked = oldDialog("guest")
    expect(words.line("needsRoom")).toBe(asked.message)
    expect(
      DIALOGUE.needsRoom.choices.map(({ id, next }) => ({
        label: words.choice(id),
        message: words.line(next),
        leaves: DIALOGUE[next].outcome === "turnAway",
      })),
    ).toEqual(
      asked.choices?.map(({ label, next }) => ({
        label,
        message: next.message,
        leaves: next.outcome === "guestTurnedAway",
      })),
    )
    expect(words.line("complaint")).toBe(oldDialog("guestComplaint").message)
    expect(words.line("assigned")).toBe(oldDialog("guestAssigned").message)
    expect(words.line("reassigned")).toBe(oldDialog("guestReassigned").message)
  })
})

it("has English and Spanish side by side, each in its own words", () => {
  expect(LOCALES).toEqual(["en", "es"])
  const [en, es] = LOCALES.map(createWords)
  for (const id of lineIds) expect(en.line(id)).not.toBe(es.line(id))
})
