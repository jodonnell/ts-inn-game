// @vitest-environment jsdom
import { expect, it } from "vitest"
import { render, screen } from "@testing-library/react"
import { createControls } from "@/src/session/controls"
import { innWorld } from "@/src/sim/rooms"
import { App } from "@/src/ui/App"
import { createPictures } from "@/src/ui/pictures"
import { BY_DOOR, gameWith, pictureOf } from "./inn"

it("shows the game's HUD, with no message", () => {
  const pictures = createPictures()
  pictures.show(pictureOf(gameWith({ ann: { place: BY_DOOR } })))
  const controls = createControls([])
  const playing = { world: innWorld, playerId: "ann", pictures, controls }
  render(<App locale="en" playing={playing} />)

  expect(screen.getByText("Go into Room 1")).toBeDefined()
  expect(screen.queryByRole("alert")).toBeNull()
})

it.each([
  ["en", /needs 3D graphics \(WebGL\)/],
  ["es", /necesita gráficos 3D \(WebGL\)/],
] as const)(
  "says in %s what to do if the game can't be drawn",
  (locale, text) => {
    render(<App locale={locale} playing={null} />)

    const alert = screen.getByRole("alert")
    expect(alert.textContent).toMatch(text)
    expect(alert.closest("[lang]")?.getAttribute("lang")).toBe(locale)
  },
)
