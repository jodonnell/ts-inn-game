// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { COLOURS, SIGNS } from "@/src/game/sim/spotter/lock"
import { Lockpad, Painted } from "@/src/game/ui/spotter/Lockpad"
import { beginOut } from "../../sim/spotter/out"

/* The two halves of the lock: what the pilot has at the desk, and what the walker has read. */

afterEach(cleanup)
const lock = beginOut().hunt.lock!
const press = (key: string) => fireEvent.keyDown(window, { key })

describe("the pilot's", () => {
  const show = (more = {}) => {
    const say = vi.fn()
    render(<Lockpad {...{ lock, say, isResting: false, ...more }} />)
    return say
  }

  it("has a digit for each sign in each colour, but not what is painted", () => {
    show()
    const cells = screen.getAllByRole("cell").map((each) => each.textContent)
    expect(cells).toEqual(lock.table.map(String))
    expect(screen.queryByRole("list", { name: /painted/i })).toBeNull()
  })

  it("gives the code with its last digit, typed or clicked", () => {
    const say = show()
    for (const key of ["1", "2", "9", "Backspace", "3"]) press(key)
    expect(say).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole("button", { name: "4" }))
    expect(say).toHaveBeenCalledExactlyOnceWith("code:1234")
    press("5")
    expect(say).toHaveBeenCalledOnce()
  })

  it("takes nothing right after a wrong one", () => {
    const say = show({ isResting: true })
    for (const key of ["1", "2", "3", "4"]) press(key)
    expect(say).not.toHaveBeenCalled()
  })

  it("shows what a helper has read to them, once they have", () => {
    const boards = lock.boards.map((each) => ({ ...each, isRead: true }))
    show({ lock: { ...lock, boards }, isTold: true })
    expect(screen.getAllByRole("list", { name: /painted/i })).toHaveLength(2)
  })
})

describe("the walker's", () => {
  const show = (...read: readonly boolean[]) => {
    const boards = lock.boards.map((each, i) => ({ ...each, isRead: read[i] }))
    render(<Painted lock={{ ...lock, boards }} />)
    return screen
      .queryAllByRole("img")
      .map((each) => each.getAttribute("aria-label"))
  }

  it("has nothing until they have been there", () => {
    expect(show(false, false)).toEqual([])
  })

  it("has the signs of one place, and the colours of the other", () => {
    expect(show(true, false)).toEqual(lock.signs.map((each) => SIGNS[each]))
    cleanup()
    expect(show(false, true)).toEqual(lock.colours.map((each) => COLOURS[each]))
  })
})
