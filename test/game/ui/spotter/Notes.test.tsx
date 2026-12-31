// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import {
  ARROWS,
  CLUES,
  COLOURS,
  LONG,
  MOST_IN_PILE,
  SIGNS,
} from "@/src/game/sim/spotter/clues"
import { Notes } from "@/src/game/ui/spotter/Notes"

/* What the pilot notes down while the walker says what they see. */

afterEach(cleanup)
const MANY = {
  ...{ signs: SIGNS.length, colours: COLOURS.length },
  ...{ piles: MOST_IN_PILE, arrows: ARROWS.length },
} as const
const show = () => render(<Notes friend="Chief" kinds={["signs", "colours"]} />)
const note = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name: `Note ${name}` }))
const rowOf = (name: RegExp) =>
  [...screen.getByRole("list", { name }).querySelectorAll("li")].map(
    (each) =>
      each.querySelector("[aria-label]")?.getAttribute("aria-label") ?? "",
  )

describe("the notes", () => {
  it("begin empty, with room for the four of each clue", () => {
    show()
    for (const name of [/Signs/, /boxes/])
      expect(rowOf(name)).toEqual(Array(LONG).fill("Empty"))
  })

  it("have every one that a clue can be made of", () => {
    for (const kind of CLUES) {
      const other = CLUES.find((each) => each !== kind)!
      render(<Notes friend="Chief" kinds={[kind, other]} />)
      expect(screen.getAllByRole("button", { name: /^Note / })).toHaveLength(
        MANY[kind] + MANY[other],
      )
      cleanup()
    }
  })

  it("go from left to right, each clue in a row of its own", () => {
    show()
    note("moon")
    note("red")
    note("star")
    expect(rowOf(/Signs/).slice(0, 3)).toEqual([
      "Clear moon",
      "Clear star",
      "Empty",
    ])
    expect(rowOf(/boxes/)[0]).toBe("Clear red")
  })

  it("can have one cleared, whose place the next one takes", () => {
    show()
    for (const each of ["moon", "star", "eye"]) note(each)
    fireEvent.click(screen.getByRole("button", { name: "Clear star" }))
    expect(rowOf(/Signs/)[1]).toBe("Empty")
    expect(rowOf(/Signs/)[2]).toBe("Clear eye")
    note("hook")
    expect(rowOf(/Signs/)[1]).toBe("Clear hook")
  })

  it("take no fifth", () => {
    show()
    for (const each of ["moon", "star", "eye", "hook", "fork"]) note(each)
    expect(rowOf(/Signs/)).not.toContain("Clear fork")
  })
})
