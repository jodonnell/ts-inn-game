import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import {
  emptyEvening,
  last,
  playUntil,
  sitting,
  townIn,
} from "../sim/townNight"

/* A game saved with people from the town in it: see townspeople.ts in src/sim. */

const evening = last(
  playUntil(
    emptyEvening(),
    (state) =>
      sitting(state).length > 0 &&
      townIn(state).some(({ does }) => does === "comes"),
  ),
)

describe("a saved evening in the bar", () => {
  it("goes on with everybody from the town where they were", () => {
    expect(readSave(writeSave(evening))).toEqual({
      ...{ ok: true, state: evening },
    })
  })
})
