// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { freshPuzzle, PUZZLES, pairOf } from "@/src/game/sim/spotter/clues"
import { Lockpad, newsOf } from "@/src/game/ui/spotter/Lockpad"
import { beginOut } from "../../sim/spotter/out"

/* The two halves of the lock: what the pilot has at the desk, and what the walker has read. */

afterEach(cleanup)
const lock = beginOut().hunt.lock!
const press = (key: string) =>
  fireEvent.keyDown(window, {
    ...{ key, code: /\d/.test(key) ? `Digit${key}` : key },
  })

describe("the pilot's", () => {
  const show = (more = {}) => {
    const say = vi.fn()
    render(<Lockpad {...{ lock, say, rests: 0, ...more }} />)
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

  it("takes digits while one flies down with Shift, and from the number pad", () => {
    const say = show()
    fireEvent.keyDown(window, { key: "!", code: "Digit1", shiftKey: true })
    fireEvent.keyDown(window, { key: "End", code: "Numpad1" })
    fireEvent.keyDown(window, { key: "é", code: "Digit2" })
    press("3")
    expect(say).toHaveBeenCalledExactlyOnceWith("code:1123")
  })

  it("leaves shortcuts to the browser", () => {
    const say = show()
    for (const key of ["1", "2", "3", "4"])
      fireEvent.keyDown(window, { key, code: `Digit${key}`, ctrlKey: true })
    expect(say).not.toHaveBeenCalled()
  })

  it("takes the last digit back by a click too", () => {
    const say = show()
    for (const key of ["1", "2"]) press(key)
    fireEvent.click(screen.getByRole("button", { name: "Delete" }))
    for (const key of ["3", "4", "5"]) press(key)
    expect(say).toHaveBeenCalledExactlyOnceWith("code:1345")
  })

  it("shows the code that was given until it is answered, and that it was wrong", () => {
    const all = { lock, say: vi.fn() }
    const { rerender } = render(<Lockpad {...all} rests={0} />)
    for (const key of ["1", "2", "3", "4"]) press(key)
    expect(screen.getByRole("status").textContent).toBe("1234")
    rerender(<Lockpad {...all} rests={5} />)
    expect(screen.getByRole("status").textContent).toBe("1234")
    expect(screen.getByRole("alert").textContent).toMatch(/wrong.*5 s/i)
    rerender(<Lockpad {...all} rests={0} />)
    expect(screen.getByRole("status").textContent).not.toMatch(/\d/)
    expect(screen.queryByRole("alert")).toBeNull()
  })

  it("says each colour in a letter too, for who can't tell them apart", () => {
    const puzzle = { ...lock.puzzle, kinds: ["signs", "colours"] as const }
    show({ lock: { ...lock, puzzle: { ...puzzle, table: Array(24).fill(1) } } })
    for (const [name, letter] of [
      ["red", "R"],
      ["yellow", "Y"],
      ["green", "G"],
      ["blue", "B"],
    ])
      expect(screen.getByRole("img", { name }).textContent).toBe(letter)
  })

  it("takes nothing right after a wrong one", () => {
    const say = show({ rests: 5 })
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
  expect(newsOf(lock, 0, "Chief")).toMatch(/locked.*Chief/)
  expect(newsOf(lock, 400, "Chief")).toBeNull()
  // Whoever stands before it is told again.
  expect(newsOf(lock, 400, "Chief", true)).toMatch(/locked.*Chief/)
  expect(newsOf({ ...lock, isOpen: true }, 400, "Chief")).toMatch(/open/)
  expect(newsOf(null, 0, "Chief")).toBeNull()
})
