// @vitest-environment jsdom
import { expect, it } from "vitest"
import { render, screen } from "@testing-library/react"
import { App } from "@/src/ui/App"

it("shows the new game's placeholder", () => {
  render(<App canDraw />)

  expect(screen.getByRole("heading", { name: "New game" })).toBeDefined()
  expect(screen.queryByRole("alert")).toBeNull()
})

it("says what to do when the browser can't draw the game", () => {
  render(<App canDraw={false} />)

  expect(screen.getByRole("alert").textContent).toMatch(/WebGL/)
  expect(screen.queryByRole("heading")).toBeNull()
})
