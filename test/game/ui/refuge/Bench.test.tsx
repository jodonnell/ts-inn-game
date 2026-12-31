// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { NOTHING } from "@/src/game/sim/refuge/begin"
import { MAKES, NONE_MADE, type MakeId } from "@/src/game/sim/refuge/making"
import type { Refuge } from "@/src/game/sim/refuge/state"
import { talkOf } from "@/src/game/sim/refuge/talk"
import { beginSpotter } from "@/src/game/sim/spotter/begin"
import { Bench } from "@/src/game/ui/refuge/Bench"
import { MADE_NAMES } from "@/src/game/ui/refuge/words"

/* The window of the workbench: all that can be made, and what it takes. */

afterEach(cleanup)
const { refuge } = beginSpotter({ seed: 5, players: ["p1", "p2"] })
const show = (more: Partial<Refuge>, cursor: string | null = null) => {
  const now: Refuge = {
    ...{ ...refuge, talk: { with: "bench", line: "bench.waits" } },
    ...more,
  }
  const controls = {
    ...{ choose: vi.fn(), pointAt: vi.fn() },
    ...{ cursor: () => cursor, watchCursor: () => () => undefined },
  }
  render(<Bench {...{ refuge: now, controls, said: talkOf(now)! }} />)
  return controls
}
const cardOf = (id: MakeId) =>
  screen.getByRole("listitem", { name: MADE_NAMES[id] })

it("has a card for each, with how much there is of what it takes", () => {
  show({ bag: { ...NOTHING, wood: 1 } })
  for (const id of Object.keys(MAKES) as MakeId[])
    expect(cardOf(id)).toBeTruthy()
  expect(cardOf("frame").textContent).toMatch(/Wood\s*1\/2/)
})

it("makes one by a click, and only what there is enough for", () => {
  const { choose } = show({ bag: { ...NOTHING, wood: 1 } })
  fireEvent.click(cardOf("frame").querySelector("button")!)
  expect(choose).not.toHaveBeenCalled()
  fireEvent.click(cardOf("aerial").querySelector("button")!)
  expect(choose).toHaveBeenCalledExactlyOnceWith("make:aerial")
})

it("shows which level one has, and nothing to press at the last", () => {
  show({ made: { ...NONE_MADE, owns: ["vest", "frame", "frame"] } })
  expect(cardOf("vest").textContent).toContain("Level 1 of 2")
  expect(cardOf("frame").textContent).toContain("Level 2 of 2")
  expect(cardOf("frame").querySelector("button")).toBeNull()
})

it("marks the one that E would make", () => {
  show({ bag: { ...NOTHING, wood: 1 } }, "make:aerial")
  expect(
    cardOf("aerial").querySelector("button")!.getAttribute("data-is-marked"),
  ).toBe("true")
})

it("offers to repair a vest with a broken plate, for scrap", () => {
  const { choose } = show({
    bag: { ...NOTHING, metal: 1 },
    made: { ...NONE_MADE, owns: ["vest", "vest"], torn: 1 },
  })
  const vest = cardOf("vest")
  expect(vest.textContent).toContain("1 of 2 plates broken")
  expect(vest.textContent).toMatch(/Scrap\s*1\/1/)
  fireEvent.click(vest.querySelector("button")!)
  expect(choose).toHaveBeenCalledExactlyOnceWith("make:vest")
})
