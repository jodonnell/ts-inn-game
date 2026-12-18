// @vitest-environment jsdom
import { expect, it } from "vitest"
import { render, screen } from "@testing-library/react"
import { App } from "@/src/ui/App"

it("shows the new game's placeholder", () => {
  render(<App />)

  expect(screen.getByRole("heading", { name: "New game" })).toBeDefined()
})
