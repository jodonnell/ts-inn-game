// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { createControls } from "@/src/session/controls"
import { innWorld } from "@/src/sim/rooms"
import { mountUi } from "@/src/game/ui"
import { App, type Notice } from "@/src/game/ui/App"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { behindDesk, withShopOpen } from "@/src/game/sim/shopByDay"
import { begun, withAt } from "../sim/days"
import { createPictures } from "@/src/ui/pictures"
import { BY_DOOR, gameWith, pictureOf } from "../../ui/inn"

afterEach(() => vi.unstubAllGlobals())

it("has the browser paint the report's sign as it starts, for nobody to notice", () => {
  let draw: FrameRequestCallback = () => {}
  vi.stubGlobal("requestAnimationFrame", (next: FrameRequestCallback) => {
    draw = next
    return 1
  })
  render(<App locale="en" playing={null} notice={null} />)
  const sign = document.querySelector(".brass-sign")!
  // Stars take the browser as long as the sign itself.
  expect(sign.querySelector('[data-is-given="true"]')).not.toBeNull()
  expect(sign.closest(".warm-up")!.hasAttribute("inert")).toBe(true)
  expect(screen.queryByRole("dialog")).toBeNull()
  expect(document.activeElement).toBe(document.body)

  // While the inn is built nothing is painted, however long that takes.
  act(() => [0, 9000].forEach((now) => draw(now)))
  expect(document.querySelector(".brass-sign")).not.toBeNull()
  act(() => {
    for (let now = 9000; now < 14_000; now += 16) draw(now)
  })
  expect(document.querySelector(".brass-sign")).toBeNull()
})

it("has nobody to hire in the shop of a game with a town, and all in one without", () => {
  const [{ place }, controls] = [
    { place: behindDesk(innWorld, TOWN_CONFIG)! },
    createControls([]),
  ]
  const open = withAt(begun(), place)
  const state = withShopOpen(
    { ...open, kitchen: { opensOn: 0 } },
    "ann",
    TOWN_CONFIG,
  )
  const { town: _, ...classic } = state
  void _
  const shown = [state, classic].map((each) => {
    const pictures = createPictures()
    pictures.show(pictureOf(each))
    const playing = { world: innWorld, playerId: "ann", pictures, controls }
    const { unmount } = render(
      <App locale="en" playing={playing} notice={null} />,
    )
    const sees = Array.from({ length: 9 }, () => {
      const { textContent } = screen.getByRole("dialog")
      const next = document.querySelector(".turns.next")
      if (next) fireEvent.click(next)
      return textContent
    })
    unmount()
    return sees.join()
  })
  expect(shown[0]).not.toContain("Lyle")
  expect(shown[1]).toContain("Lyle")
})

it("shows the game's HUD, with no message", () => {
  const pictures = createPictures()
  pictures.show(pictureOf(gameWith({ ann: { place: BY_DOOR } })))
  const controls = createControls([])
  const playing = { world: innWorld, playerId: "ann", pictures, controls }
  render(<App locale="en" playing={playing} notice={null} />)

  expect(screen.getByText("E Open the door")).toBeDefined()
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
  expect(screen.getByText("E Open the door")).toBeDefined()
  const { textContent } = screen.getByRole("status")
  expect(textContent).toMatch(/stopped\. It goes on by itself/)
  // It goes on in a hidden window too, so that is no help.
  expect(textContent).not.toMatch(/side by side/)
  expect(screen.queryByRole("button")).toBeNull()
})

it("has the menu over the game say that it has stopped", () => {
  const pictures = createPictures()
  pictures.show(pictureOf(gameWith({ ann: { place: BY_DOOR } })))
  const controls = createControls([])
  const onLeave = vi.fn()
  const menu = { role: "guest", onLeave, onOpen: vi.fn() } as const
  const app = (notice: Notice | null) => (
    <App
      locale="en"
      playing={{ world: innWorld, playerId: "ann", pictures, controls, menu }}
      notice={notice}
      onLeave={onLeave}
    />
  )
  const toMain = () => screen.queryByText("Back to the menu")
  const { rerender } = render(app({ kind: "lost" }))
  expect(toMain()).not.toBeNull()
  fireEvent.keyDown(window, { key: "Escape" })
  // The notice would be behind it, where Tab still got to its button.
  expect(toMain()).toBeNull()
  const dialog = screen.getByRole("dialog")
  const line = dialog.querySelector("[aria-live=polite]")!
  expect(line.textContent).toMatch(/gone quiet.* stopped/)
  expect(dialog.textContent).not.toMatch(/goes on meanwhile/)

  // It is read out as it changes, so it's the same line all along.
  rerender(app(null))
  expect(line.textContent).toBe("The game goes on meanwhile.")
  rerender(app({ kind: "lost" }))
  expect(line.textContent).toMatch(/gone quiet/)
  expect(toMain()).toBeNull()
  fireEvent.keyDown(window, { key: "Escape" })
  expect(screen.queryByRole("dialog")).toBeNull()
  expect(toMain()).not.toBeNull()
})

it("offers the menu with a notice, to who plays online", () => {
  const onLeave = vi.fn()
  const { rerender } = render(
    <App
      {...{ locale: "en", playing: null, onLeave }}
      notice={{ kind: "lost" }}
    />,
  )
  fireEvent.click(screen.getByRole("button", { name: "Back to the menu" }))
  expect(onLeave).toHaveBeenCalledOnce()
  rerender(<App {...{ locale: "en", playing: null, notice: null, onLeave }} />)
  expect(screen.queryByRole("button")).toBeNull()
})

it("can be given something else to show", async () => {
  const root = document.createElement("div")
  document.body.append(root)
  const ui = await act(async () =>
    mountUi(root, { locale: "en", playing: null, notice: null }),
  )
  expect(root.querySelector(".message")).toBeNull()
  const notice = { kind: "taken", seat: 2 } as const
  await act(async () => ui.update({ locale: "en", playing: null, notice }))
  expect(root.textContent).toMatch(/^Player 2/)
  await act(async () => ui.unmount())
  expect(root.childElementCount).toBe(0)
  root.remove()
})
