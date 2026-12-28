import { describe, expect, it } from "vitest"
import { NO_INPUT } from "@/src/shared/sim/input"
import { errandBeside, stepErrands } from "@/src/outside/town/sim/errands"
import { packOf, whatIn } from "@/src/outside/town/sim/packing"
import type { Errand } from "@/src/outside/town/sim/state"
import { at, FIELD, street, withFighter, withNight } from "./field"

/* Something that is to be taken to a place out there, and left in it. */

const press = { ann: { ...NO_INPUT, interactPressed: true } }
const { id: spot } = FIELD.spots[0]
const errand: Errand = { what: "soap", spot }
const there = at(20.5, 11.5)
const with_ = (what: readonly ("soap" | "wood")[], place = there) =>
  withNight(withFighter(street(), place), {
    ...{ errands: [errand], packs: { ann: packOf(what) } },
  })

describe("an errand", () => {
  it("is done by who has the thing with them there, on one press", () => {
    const before = with_(["wood", "soap"])
    expect(errandBeside(FIELD, before, "ann")).toEqual(errand)
    const { street: next, inputs } = stepErrands(FIELD, before, press, 7)
    expect(whatIn(next.night.packs.ann)).toEqual(["wood"])
    expect(next.night.errands).toEqual([{ ...errand, leftAt: 7 }])
    // It isn't searched by the same press.
    expect(inputs.ann?.interactPressed).toBe(false)
    expect(errandBeside(FIELD, next, "ann")).toBeNull()
  })

  it("isn't done without a press, without the thing, or elsewhere", () => {
    const before = with_(["soap"])
    expect(stepErrands(FIELD, before, {}, 7).street).toBe(before)
    for (const each of [with_(["wood"]), with_(["soap"], at(24.5, 11.5))]) {
      const next = stepErrands(FIELD, each, press, 7)
      expect(next.street).toBe(each)
      expect(next.inputs.ann?.interactPressed).toBe(true)
    }
  })

  it("isn't done by who lies there", () => {
    const down = withFighter(with_(["soap"]), { down: { since: 0, helped: 0 } })
    expect(stepErrands(FIELD, down, press, 7).street).toBe(down)
  })
})
