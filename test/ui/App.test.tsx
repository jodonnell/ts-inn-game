// @vitest-environment jsdom
import { expect, it } from "vitest"
import { act, render, screen } from "@testing-library/react"
import { createControls } from "@/src/session/controls"
import { innWorld } from "@/src/sim/rooms"
import { mountUi } from "@/src/ui"
import { App } from "@/src/ui/App"
import { createPictures } from "@/src/ui/pictures"
import { BY_DOOR, gameWith, pictureOf } from "./inn"

it("shows the game's HUD, with no message", () => {
  const pictures = createPictures()
  pictures.show(pictureOf(gameWith({ ann: { place: BY_DOOR } })))
  const controls = createControls([])
  const playing = { world: innWorld, playerId: "ann", pictures, controls }
  render(<App locale="en" playing={playing} notice={null} />)

  expect(screen.getByText("E Go into Room 1")).toBeDefined()
  expect(screen.queryByRole("alert")).toBeNull()
  expect(screen.queryByRole("status")).toBeNull()
})

it.each([
  ["en", /needs 3D graphics \(WebGL\)/],
  ["es", /necesita gráficos 3D \(WebGL\)/],
] as const)(
  "says in %s what to do if the game can't be drawn",
  (locale, text) => {
    render(
      <App locale={locale} playing={null} notice={{ kind: "needsWebGL" }} />,
    )

    const alert = screen.getByRole("alert")
    expect(alert.textContent).toMatch(text)
    expect(alert.closest("[lang]")?.getAttribute("lang")).toBe(locale)
  },
)

it.each([
  [{ kind: "waiting", seat: 2 }, /^Waiting for player 2\b.*seat=2/],
  [{ kind: "waiting", seat: 1 }, /^Waiting for player 1\b.*seat=1/],
  [{ kind: "taken", seat: 1 }, /^Player 1 is already playing/],
  [{ kind: "otherVersion" }, /^One of you has an older version\b.*reload/i],
] as const)("says why there is no game: %o", (notice, text) => {
  render(<App locale="en" playing={null} notice={notice} />)
  expect(screen.getByRole("status").textContent).toMatch(text)
  expect(screen.queryByRole("alert")).toBeNull()
})

it("says over the game that it has stopped", () => {
  const pictures = createPictures()
  pictures.show(pictureOf(gameWith({ ann: { place: BY_DOOR } })))
  const controls = createControls([])
  const playing = { world: innWorld, playerId: "ann", pictures, controls }
  render(<App locale="en" playing={playing} notice={{ kind: "lost" }} />)
  expect(screen.getByText("E Go into Room 1")).toBeDefined()
  expect(screen.getByRole("status").textContent).toMatch(/side by side/)
})

it("can be given something else to show", async () => {
  const root = document.createElement("div")
  document.body.append(root)
  const ui = await act(async () =>
    mountUi(root, { locale: "en", playing: null, notice: null }),
  )
  expect(root.textContent).toBe("")
  const notice = { kind: "taken", seat: 2 } as const
  await act(async () => ui.update({ locale: "en", playing: null, notice }))
  expect(root.textContent).toMatch(/^Player 2/)
  await act(async () => ui.unmount())
  expect(root.childElementCount).toBe(0)
  root.remove()
})
