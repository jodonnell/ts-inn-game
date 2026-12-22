// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest"
import { act, fireEvent, render, screen } from "@testing-library/react"
import {
  createControls,
  type Action,
  type Controls,
} from "@/src/session/controls"
import { askedOf } from "@/src/sim/report"
import { innWorld } from "@/src/sim/rooms"
import type { GameState, Report } from "@/src/sim/state"
import { GameHud } from "@/src/ui/GameHud"
import { createPictures } from "@/src/ui/pictures"
import { createWords, type Locale } from "@/src/ui/words"
import { gameWith, IN_HALLWAY, pictureOf } from "./inn"

let down: Action[]
let controls: Controls
beforeEach(() => {
  down = []
  controls = createControls([
    {
      held: () => new Set(),
      takePressed: () => down.splice(0),
      release() {},
      dispose() {},
    },
  ])
})

const REPORT: Report = {
  ...{ toPay: 50, undone: ["room-1"], binsLeft: ["room-3"] },
  stay: { stars: 2, reasons: ["both", "longWait"] },
}
/** Ann has it open, or has closed it. */
const game = (reads?: number, change: Partial<Report> = {}) =>
  gameWith(
    { ann: { place: IN_HALLWAY, ...(reads !== undefined && { reads }) } },
    { report: { ...REPORT, ...change } },
  )

const mount = async (state: GameState, locale: Locale = "en") => {
  const pictures = createPictures()
  const playing = { world: innWorld, playerId: "ann", pictures, controls }
  const menu = { role: "host", onLeave: null, onOpen: vi.fn() } as const
  render(<GameHud words={createWords(locale)} playing={{ ...playing, menu }} />)
  /** The game's next step, and what it has for the player to do. */
  const show = async (state: GameState) => {
    await act(async () => pictures.show(pictureOf(state)))
    return controls.takeInput(askedOf(innWorld, state, "ann")).choice
  }
  await show(state)
  return { show }
}
const dialog = () => screen.queryByRole("dialog")
const button = () => screen.getByRole("button", { name: "Play on" })

describe("the report over the game", () => {
  it("tells what the guest is to pay, how the stay went and what is undone", async () => {
    await mount(game(0))
    const report = screen.getByRole("dialog", { name: "How it went" })
    const parts = [...report.querySelectorAll("dt, dd")].map(
      (each) =>
        each.querySelector("[aria-label]")?.getAttribute("aria-label") ??
        each.textContent,
    )
    expect(parts).toEqual([
      ...["To pay at check-out", "50"],
      ...["The guest's stay", "2 out of 5 stars"],
      "The bed wasn't made, and there was still stuff on the floor.",
      "They waited a long time.",
      ...["Left undone", "The master bedroom isn't made up. It pays 90."],
      "Room 3's bin wasn't emptied.",
    ])
    expect(report.querySelectorAll("[data-is-given=true]")).toHaveLength(2)
    expect(report.querySelectorAll("[data-is-given]")).toHaveLength(5)
  })

  it("says so if the room was simply ready, and only names what is undone", async () => {
    const stay = { stars: 4, reasons: [] }
    await mount(game(0, { stay, undone: [], binsLeft: [] }))
    expect(dialog()!.textContent).toContain("Their room was ready.")
    expect(dialog()!.textContent).not.toContain("Left undone")
  })

  it("tells of a bin too if that is all that is undone", async () => {
    await mount(game(0, { undone: [], binsLeft: ["room-1"] }), "es")
    expect(dialog()!.textContent).toContain(
      "Quedó pendienteFalta vaciar la papelera de la habitación principal.",
    )
  })

  it("doesn't say so of as many stars with something to tell", async () => {
    const stay = { stars: 4, reasons: ["couldChoose", "longWait"] } as const
    await mount(game(0, { stay }))
    expect(dialog()!.textContent).toContain("They waited a long time.")
    expect(dialog()!.textContent).not.toContain("Their room was ready.")
  })

  it("has no stars for a guest who was turned away", async () => {
    await mount(game(0, { toPay: 0, stay: null }), "es")
    const { textContent } = dialog()!
    expect(textContent).toContain("A pagar al salir0")
    expect(textContent).toContain("El huésped se fue sin habitación.")
    expect(screen.queryByRole("img")).toBeNull()
  })

  const ways: [string, () => unknown][] = [
    ["E or the gamepad's button", () => down.push("interact")],
    ["Escape", () => fireEvent.keyDown(window, { key: "Escape" })],
    ["Enter", () => fireEvent.keyDown(window, { key: "Enter" })],
    ["a click or tap", () => fireEvent.click(button())],
  ]
  it.each(ways)("is closed with %s, but not at once", async (_, press) => {
    const { show } = await mount(game(2))
    press()
    expect(await show(game(1))).toBeNull()
    // Nor does that count once it can be closed.
    expect(await show(game(0))).toBeNull()
    expect(dialog()).not.toBeNull()
    press()
    expect(await show(game(0))).toBe("playOn")
    await show(game())
    expect(dialog()).toBeNull()
  })

  it("takes a key held down, or a double click, for nothing", async () => {
    const { show } = await mount(game(0))
    fireEvent.keyDown(window, { key: "Escape", repeat: true })
    fireEvent.keyDown(button(), { key: "Enter", repeat: true })
    // It ends what is being written, as in Japanese.
    fireEvent.keyDown(window, { key: "Enter", isComposing: true })
    fireEvent.click(button(), { detail: 2 })
    expect(await show(game(0))).toBeNull()
  })

  it("has the focus, and is read out, with nothing behind it to be reached", async () => {
    const { show } = await mount(game())
    const before = screen.getByRole("button", { name: "Menu" })
    before.focus()
    await show(game(3))
    expect(document.activeElement).toBe(button())
    expect(dialog()!.getAttribute("aria-modal")).toBe("true")
    const told = dialog()!.getAttribute("aria-describedby")!
    expect(document.getElementById(told)!.textContent).toMatch(/check-out50/)
    expect(document.querySelector(".hud")!.hasAttribute("inert")).toBe(true)
    // A click beside the button leaves it the focus.
    expect(fireEvent.mouseDown(dialog()!)).toBe(false)

    await show(game())
    expect(document.activeElement).toBe(before)
    expect(document.querySelector(".hud")!.hasAttribute("inert")).toBe(false)
  })

  it("waits for who has the menu open, and then has the focus", async () => {
    const { show } = await mount(game())
    fireEvent.keyDown(window, { key: "Escape" })
    await show(game(0))
    expect(dialog()!.textContent).not.toContain("How it went")
    fireEvent.keyDown(window, { key: "Escape" })
    expect(dialog()!.textContent).toContain("How it went")
    expect(document.activeElement).toBe(button())
    expect(await show(game(0))).toBeNull()
  })
})
