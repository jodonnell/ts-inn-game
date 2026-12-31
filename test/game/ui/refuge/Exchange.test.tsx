// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { talkOf } from "@/src/game/sim/refuge/talk"
import type { Thing } from "@/src/game/sim/refuge/state"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { Belongings, Exchange } from "@/src/game/ui/refuge/Exchange"
import {
  begin,
  homeWith,
  refugeOf,
  talkTo,
  tell,
  wanting,
} from "../../sim/refuge/evening"

/* What one has beside what somebody has, to be dragged over to them. */

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})
/** What is theirs is to the right of this, for a page that has no places by itself. */
const MIDDLE = 100
beforeEach(() => {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    function (this: Element) {
      const isTheirs = this.getAttribute("data-side") === "theirs"
      return new DOMRect(isTheirs ? MIDDLE : 0, 0, MIDDLE, 100)
    },
  )
})

const show = (state: SpotterState, marked: string | null = null) => {
  const choose = vi.fn()
  const refuge = refugeOf(state)
  const controls = {
    ...{ choose, pointAt: vi.fn(), cursor: () => marked },
    watchCursor: () => () => undefined,
  }
  render(<Exchange {...{ refuge, controls, said: talkOf(refuge)! }} />)
  return choose
}
const drag = (name: RegExp, to: number) => {
  const thing = screen.getByRole("button", { name })
  fireEvent.pointerDown(thing, { button: 0, clientX: 10, clientY: 10 })
  fireEvent.pointerMove(window, { clientX: to, clientY: 10 })
  fireEvent.pointerUp(window, { clientX: to, clientY: 10 })
}
const home = wanting(homeWith(begin(), ["tins", "wood", "shotgun"]), {
  ...{ cook: "food", mechanic: "fuel" },
})

describe("giving", () => {
  it("is dragging something over to who is talked to", () => {
    const choose = show(talkTo(home, "cook"))
    drag(/Food/, MIDDLE + 50)
    expect(choose).toHaveBeenCalledWith("give:food")
  })

  it("is nothing if it is let go of elsewhere", () => {
    const choose = show(talkTo(home, "cook"))
    drag(/Food/, MIDDLE - 30)
    expect(choose).not.toHaveBeenCalled()
  })

  it("says why somebody won't have it", () => {
    const choose = show(talkTo(home, "mechanic"))
    drag(/Wood/, MIDDLE + 50)
    expect(choose).not.toHaveBeenCalled()
    expect(screen.getByRole("status").textContent).toMatch(/Lorne/)
  })

  it("has it lie with them afterwards", () => {
    const fed = tell(home, "cook", "give:food")
    show(talkTo(fed, "cook"))
    const theirs = screen.getByRole("list", { name: "Opal" })
    expect(theirs.textContent).toContain("Food")
  })
})

describe("giving to who asked for one thing", () => {
  const asks = (wants: Thing): SpotterState => {
    const wish = { hearts: 3, wants } as const
    const wishes = { mother: wish, son: wish, mechanic: wish, cook: wish }
    return { ...home, refuge: { ...home.refuge, wishes } }
  }
  const theirs = () => screen.getByRole("list", { name: "Opal" }).textContent
  const note = () => screen.getByRole("status").textContent

  it("says what that was, and marks it among one's own", () => {
    show(talkTo(asks("wood"), "cook"))
    expect(theirs()).toMatch(/wood.*[Dd]rag/)
    const isWanted = (name: RegExp) =>
      screen.getByRole("button", { name }).dataset.isWanted
    expect(isWanted(/Wood/)).toBe("true")
    expect(isWanted(/Food/)).toBe("false")
  })

  it("says that one has none of it", () => {
    show(talkTo(asks("fuel"), "cook"))
    expect(theirs()).toContain("petrol")
    expect(theirs()).toMatch(/none/)
    expect(theirs()).not.toMatch(/[Dd]rag/)
  })

  it("tells who only clicks to drag it", () => {
    const choose = show(talkTo(asks("wood"), "cook"))
    const wood = screen.getByRole("button", { name: /Wood/ })
    fireEvent.pointerDown(wood, { button: 0, clientX: 10, clientY: 10 })
    fireEvent.pointerUp(window, { clientX: 10, clientY: 10 })
    expect(choose).not.toHaveBeenCalled()
    expect(note()).toMatch(/[Dd]rag.*Opal/)
  })

  it("says which keys do it, and what E does once it is marked", () => {
    const state = talkTo(asks("wood"), "cook")
    show(state)
    expect(note()).toMatch(/W.*E/)
    cleanup()
    show(state, "give:wood")
    expect(note()).toBe("E Give the wood")
  })
})

it("shows what was made for out there too", () => {
  const made = { owns: ["vest"], rounds: 5, smokes: 2 } as const
  render(<Belongings refuge={{ ...home.refuge, made }} />)
  const text = screen.getByRole("dialog").textContent
  for (const each of ["vest", "5 rounds", "smoke ×2"])
    expect(text).toContain(each)
})

it("shows all that one has at home, also what is for out there", () => {
  render(<Belongings refuge={home.refuge} />)
  const text = screen.getByRole("dialog").textContent
  for (const each of ["Food", "Wood", "Shotgun"]) expect(text).toContain(each)
})
