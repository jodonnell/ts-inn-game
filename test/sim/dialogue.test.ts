import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { DIALOGUE } from "@/src/sim/dialogue"
import { REMARKS } from "@/src/sim/passingBy"

describe("the dialogue", () => {
  it("has no line that nobody can say, or choice to one that isn't there", () => {
    const starts = [
      ...["needsRoom", "assigned", "reassigned", "complaint", "isBetter"],
      ...["settledIn", "needsRoomAgain", "complaintAgain"],
      ...["waitsForKey", "asksIfReady"],
      ...["needsRoomImpatient", "needsRoomAngry"],
      ...["callsOut", "callsOutAngry", "givesUp"],
      ...["getOut", "getOutAgain", "stillThere"],
      ...["leak", "leakFixed"],
      ...["asksForTowel", "getsTowel", "getsTowelLate"],
      ...["checksOut", "checksOutAgain", "leavesKey"],
      // In place of a plain goodbye
      ...["goodbyeHappy", "goodbyeUnhappy"],
      // Said in passing
      ...Object.values(REMARKS).flat(),
    ]
    const answers = Object.values(DIALOGUE).flatMap(({ choices }) =>
      choices.map(({ next }) => next),
    )
    // They say that they will wait for a key whichever room it is of.
    expect(new Set([...starts, ...answers])).toEqual(
      new Set(Object.keys(DIALOGUE)),
    )
  })

  it("tells the choices of a line apart", () => {
    for (const { choices } of Object.values(DIALOGUE)) {
      expect(new Set(choices.map(({ id }) => id)).size).toBe(choices.length)
    }
  })

  it("has a guest who may choose take the master bedroom, the dearest", () => {
    const prices = Object.entries(CONFIG.roomPrices)
    const [[dearest]] = prices.toSorted(([, one], [, other]) => other - one)
    expect(DIALOGUE.choosesMaster.chooses).toBe(dearest)
  })
})
