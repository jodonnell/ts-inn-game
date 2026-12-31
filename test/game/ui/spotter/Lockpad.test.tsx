// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { freshPuzzle, PUZZLES, pairOf } from "@/src/game/sim/spotter/clues"
import { Lockpad, newsOf } from "@/src/game/ui/spotter/Lockpad"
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

  it("has all digits that any two clues need, but not what the clues are", () => {
    const seen = new Set<string>()
    for (let day = 1; day <= 6; day += 1) {
      const puzzle = freshPuzzle(5, 0, day)
      seen.add(pairOf(puzzle))
      show({ lock: { ...lock, puzzle } })
      const pad = screen.getByRole("region", { name: /lock/ })
      const digits = [...pad.querySelectorAll("td, [data-side]")].map(
        (each) => each.textContent,
      )
      expect(digits).toEqual(puzzle.table.map(String))
      expect(screen.queryByRole("list", { name: /read/ })).toBeNull()
      cleanup()
    }
    expect(seen.size).toBe(Object.keys(PUZZLES).length)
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
    expect(screen.getAllByRole("list", { name: /read/ })).toHaveLength(2)
  })
})

it("tells the walker that the door is locked only at first, and that it is open", () => {
  expect(newsOf(lock, 0)).toMatch(/locked/)
  expect(newsOf(lock, 400)).toBeNull()
  expect(newsOf({ ...lock, isOpen: true }, 400)).toMatch(/open/)
  expect(newsOf(null, 0)).toBeNull()
})
