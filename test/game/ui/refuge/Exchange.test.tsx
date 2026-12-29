// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { talkOf } from "@/src/game/sim/refuge/talk"
import type { RefugeState } from "@/src/game/sim/refuge/state"
import { Belongings, Exchange } from "@/src/game/ui/refuge/Exchange"
import { begin, homeWith, talkTo, tell } from "../../sim/refuge/evening"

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

const show = (state: RefugeState) => {
  const choose = vi.fn()
  const { refuge } = state
  const controls = {
    ...{ choose, pointAt: vi.fn(), cursor: () => null },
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
const home = homeWith(begin(), ["tins", "wood", "shotgun"])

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

it("shows all that one has at home, also what is for out there", () => {
  render(<Belongings refuge={home.refuge} />)
  const text = screen.getByRole("dialog").textContent
  for (const each of ["Food", "Wood", "Shotgun"]) expect(text).toContain(each)
})
