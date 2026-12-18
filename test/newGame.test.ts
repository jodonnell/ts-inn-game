// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"
import { act, screen } from "@testing-library/react"
import { startGame } from "@/src/newGame"

describe("startGame", () => {
  afterEach(() => {
    document.body.replaceChildren()
  })

  it("adds the React UI to the page, keeping what is there", async () => {
    document.body.innerHTML = "<p>Already here</p>"

    await act(async () => startGame())

    expect(screen.getByRole("heading", { name: "New game" })).toBeDefined()
    expect(screen.getByText("Already here")).toBeDefined()
  })
})
