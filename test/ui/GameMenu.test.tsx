// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { createControls } from "@/src/session/controls"
import type { Action, InputDevice } from "@/src/shared/session/devices"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { GameHud } from "@/src/ui/GameHud"
import type { GameMenuOptions } from "@/src/shared/ui/GameMenu"
import { createPictures } from "@/src/ui/pictures"
import { createWords } from "@/src/ui/words"
import type { Locale } from "@/src/shared/ui/locale"
import { BY_GUEST, gameWith, IN_HALLWAY, pictureOf } from "./inn"

const onLeave = vi.fn()
const onOpen = vi.fn()
let down: Action[]
beforeEach(() => {
  down = []
  vi.clearAllMocks()
})
const device: InputDevice = {
  held: () => new Set(),
  takePressed: () => down.splice(0),
  release() {},
  dispose() {},
}
const PLAYING = gameWith({ ann: { place: IN_HALLWAY } })

const mount = async (
  menu: Partial<GameMenuOptions> = {},
  { state = PLAYING, locale = "en" as Locale } = {},
) => {
  const pictures = createPictures()
  const show = (state: GameState) =>
    act(async () => pictures.show(pictureOf(state)))
  const controls = createControls([device])
  const view = render(
    <GameHud
      words={createWords(locale)}
      playing={{
        ...{ world: innWorld, playerId: "ann", pictures, controls },
        menu: { role: "alone", onLeave, onOpen, ...menu },
      }}
    />,
  )
  await show(state)
  /** The game's next step, which takes what went down. */
  const step = () => act(async () => void controls.takeInput(null))
  return { ...view, show, step }
}
const button = (name: string | RegExp) => screen.getByRole("button", { name })
const dialog = () => screen.queryByRole("dialog")
const escape = () => fireEvent.keyDown(window, { key: "Escape" })
const pause = () => act(() => new Promise((resolve) => setTimeout(resolve, 50)))

describe("the menu over a game", () => {
  it("opens and closes with Escape, and has the keys meanwhile", async () => {
    await mount()
    expect(dialog()).toBeNull()
    expect(onOpen).not.toHaveBeenCalled()
    escape()
    expect(dialog()!.getAttribute("aria-modal")).toBe("true")
    expect(onOpen).toHaveBeenCalledExactlyOnceWith(true)
    expect(document.activeElement).toBe(button("Keep playing"))
    // Nothing behind it can be reached, with Tab or by a screen reader.
    expect(document.querySelector(".hud")!.hasAttribute("inert")).toBe(true)
    escape()
    expect(dialog()).toBeNull()
    expect(onOpen).toHaveBeenLastCalledWith(false)
    expect(document.querySelector(".hud")!.hasAttribute("inert")).toBe(false)
    expect(onLeave).not.toHaveBeenCalled()
  })

  it("opens and closes with a gamepad's button for it too", async () => {
    const { step } = await mount()
    down = ["menu"]
    await step()
    expect(dialog()).not.toBeNull()
    down = ["menu"]
    await vi.waitFor(() => expect(dialog()).toBeNull())
    expect(onLeave).not.toHaveBeenCalled()
  })

  it("goes one step back with a gamepad's B, and then out", async () => {
    await mount({ role: "host" })
    escape()
    fireEvent.click(button("Leave the game"))
    down = ["back"]
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(button("Keep playing")),
    )
    down = ["back"]
    await vi.waitFor(() => expect(dialog()).toBeNull())
    expect(onLeave).not.toHaveBeenCalled()
  })

  it("stays shut for a gamepad where Escape doesn't open it", async () => {
    const { step } = await mount(
      {},
      { state: gameWith({ ann: { place: IN_HALLWAY } }, { playFrom: null }) },
    )
    down = ["menu"]
    await step()
    expect(dialog()).toBeNull()
  })

  it("takes Escape held down as one press", async () => {
    await mount()
    const again = { key: "Escape", repeat: true }
    fireEvent.keyDown(window, again)
    expect(dialog()).toBeNull()
    escape()
    fireEvent.keyDown(window, again)
    expect(dialog()).not.toBeNull()
  })

  it("opens with a click, which leaves the focus alone", async () => {
    await mount()
    expect(fireEvent.mouseDown(button("Menu"))).toBe(false)
    fireEvent.click(button("Menu"))
    expect(dialog()).not.toBeNull()
    fireEvent.click(button("Keep playing"))
    expect(dialog()).toBeNull()
    expect(document.activeElement).toBe(document.body)
  })

  it("gives the focus back to the button that opened it", async () => {
    await mount()
    button("Menu").focus()
    fireEvent.click(button("Menu"))
    escape()
    expect(document.activeElement).toBe(button("Menu"))
  })

  it("is walked through with the game's own keys", async () => {
    await mount()
    escape()
    down = ["down"]
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(button("Leave the game")),
    )
    await pause()
    down = ["interact"]
    await vi.waitFor(() => expect(onLeave).toHaveBeenCalledOnce())
  })

  it("stays shut where Escape has no such meaning", async () => {
    const line = "needsRoom" as const
    const talk = { guest: "soaked-guest", line, since: 0 }
    const { show } = await mount(
      {},
      { state: gameWith({ ann: { place: BY_GUEST, talk } }) },
    )
    for (const state of [
      null,
      gameWith({ ann: { place: IN_HALLWAY } }, { playFrom: null }),
    ]) {
      if (state) await show(state)
      escape()
      expect(dialog()).toBeNull()
      expect(screen.queryByRole("button", { name: "Menu" })).toBeNull()
    }
    // That ends what is being written, as in Japanese.
    await show(PLAYING)
    fireEvent.keyDown(window, { key: "Escape", isComposing: true })
    expect(dialog()).toBeNull()
  })

  it("is gone with the game, and lets go of the keys", async () => {
    const { unmount } = await mount()
    escape()
    unmount()
    expect(onOpen).toHaveBeenLastCalledWith(false)
  })

  it.each([
    ["alone", "en", /^The game is paused/],
    ["host", "en", /^The game goes on meanwhile/],
    ["guest", "es", /^La partida sigue mientras tanto/],
  ] as const)(
    "says what the game does, and how to play: %s",
    async (role, locale, text) => {
      await mount({ role }, { locale })
      escape()
      expect(screen.getByText(text)).toBeDefined()
      expect(document.querySelectorAll(".how-to kbd").length).toBeGreaterThan(5)
    },
  )

  it.each([
    [true, "en", /It's saved, so you can leave/],
    [false, "en", /It can't be saved .* leaving ends it/],
    [true, "es", /Está guardada/],
    [false, "es", /no se puede guardar.* se acaba/],
  ] as const)(
    "promises that a game alone is saved only if it is: %s, in %s",
    async (isSaved, locale, text) => {
      await mount({ isSaved }, { locale })
      escape()
      expect(screen.getByText(text)).toBeDefined()
    },
  )

  it.each(["alone", "guest"] as const)(
    "leaves at once for who ends no game of another: %s",
    async (role) => {
      await mount({ role })
      escape()
      fireEvent.click(button("Leave the game"))
      expect(onLeave).toHaveBeenCalledOnce()
    },
  )

  it("asks a host once, as it ends the game for both", async () => {
    await mount({ role: "host" })
    escape()
    fireEvent.click(button("Leave the game"))
    expect(onLeave).not.toHaveBeenCalled()
    expect(dialog()!.textContent).toMatch(/stops for both of you/)
    expect(document.activeElement).toBe(button("Back"))
    // One step back, and not out of the menu
    escape()
    expect(document.activeElement).toBe(button("Keep playing"))

    // A double click doesn't answer for them.
    const twice = [1, 2].map((detail) => ({ detail }))
    fireEvent.click(button("Leave the game"), twice[0])
    fireEvent.click(button("End the game"), twice[1])
    expect(onLeave).not.toHaveBeenCalled()
    fireEvent.click(button("End the game"), twice[0])
    expect(onLeave).toHaveBeenCalledOnce()
  })

  it.each([
    [
      true,
      "en",
      /^Leave the game.* can't play on without you\. It's saved, so you can host it again/,
    ],
    [false, "en", /stops for both of you.* can't be saved in this browser/],
    [
      true,
      "es",
      /^Salir de la partida.* no puede seguir sin ti\. Está guardada/,
    ],
    [false, "es", /se detiene para los dos.* no se puede guardar/],
  ] as const)(
    "tells a host what becomes of the game, saved: %s, in %s",
    async (isSaved, locale, text) => {
      await mount({ role: "host", isSaved }, { locale })
      escape()
      const leave = locale === "en" ? "Leave the game" : "Salir de la partida"
      fireEvent.click(button(leave))
      expect(dialog()!.textContent).toMatch(text)
      // Nothing that is saved is ended for good.
      const end = locale === "en" ? "End the game" : "Terminar la partida"
      fireEvent.click(button(isSaved ? leave : end))
      expect(onLeave).toHaveBeenCalledOnce()
    },
  )

  it("has no way out where there is no menu to go to", async () => {
    await mount({ role: "host", onLeave: null })
    escape()
    expect(button("Keep playing")).toBeDefined()
    expect(screen.queryByRole("button", { name: /Leave/ })).toBeNull()
  })
})
