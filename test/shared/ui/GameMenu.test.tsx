// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { createControls } from "@/src/shared/session/controls"
import type { Action, InputDevice } from "@/src/shared/session/devices"
import {
  GameMenu,
  useGameMenu,
  type GameMenuOptions,
} from "@/src/shared/ui/GameMenu"
import { TOY_WORDS as words } from "./toyWords"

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
type Shown = Readonly<{
  menu: GameMenuOptions
  controls: ReturnType<typeof createControls>
  canOpen: boolean
}>
/** A game with nothing in it but the menu, and the button for it. */
const Game = ({ menu, controls, canOpen }: Shown) => {
  const { isOpen, open, close } = useGameMenu(menu, controls, canOpen)
  return (
    <>
      <button
        type="button"
        inert={isOpen}
        onMouseDown={(event) => event.preventDefault()}
        onClick={open}
      >
        menu
      </button>
      {isOpen && (
        <GameMenu
          {...{ words, controls, menu }}
          isLost={false}
          onClose={close}
        />
      )}
    </>
  )
}

const mount = ({ canOpen = true, role = "host" as "host" | "guest" } = {}) => {
  const controls = createControls([device])
  const menu = { role, onLeave, onOpen }
  const show = (canOpen: boolean) => <Game {...{ menu, controls, canOpen }} />
  const view = render(show(canOpen))
  /** The game's next step, which takes what went down. */
  const step = () => act(async () => void controls.takeInput(null))
  return { ...view, step }
}
const button = (name: string | RegExp) => screen.getByRole("button", { name })
const dialog = () => screen.queryByRole("dialog")
const escape = () => fireEvent.keyDown(window, { key: "Escape" })
const pause = () => act(() => new Promise((resolve) => setTimeout(resolve, 50)))

describe("the menu over a game", () => {
  it("opens and closes with Escape, and has the keys meanwhile", () => {
    mount()
    expect(dialog()).toBeNull()
    expect(onOpen).not.toHaveBeenCalled()
    escape()
    expect(dialog()!.getAttribute("aria-modal")).toBe("true")
    expect(onOpen).toHaveBeenCalledExactlyOnceWith(true)
    expect(document.activeElement).toBe(button("keepPlaying"))
    escape()
    expect(dialog()).toBeNull()
    expect(onOpen).toHaveBeenLastCalledWith(false)
    expect(onLeave).not.toHaveBeenCalled()
  })

  it("opens and closes with a gamepad's button for it too", async () => {
    const { step } = mount()
    down = ["menu"]
    await step()
    expect(dialog()).not.toBeNull()
    down = ["menu"]
    await vi.waitFor(() => expect(dialog()).toBeNull())
    expect(onLeave).not.toHaveBeenCalled()
  })

  it("goes one step back with a gamepad's B, and then out", async () => {
    mount()
    escape()
    fireEvent.click(button("leaveGame"))
    down = ["back"]
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(button("keepPlaying")),
    )
    down = ["back"]
    await vi.waitFor(() => expect(dialog()).toBeNull())
    expect(onLeave).not.toHaveBeenCalled()
  })

  it("stays shut where it can't be opened, whatever is pressed", async () => {
    const { step } = mount({ canOpen: false })
    down = ["menu"]
    await step()
    escape()
    expect(dialog()).toBeNull()
  })

  it("takes Escape held down as one press", async () => {
    mount()
    const again = { key: "Escape", repeat: true }
    fireEvent.keyDown(window, again)
    expect(dialog()).toBeNull()
    escape()
    fireEvent.keyDown(window, again)
    expect(dialog()).not.toBeNull()
  })

  it("opens with a click, which leaves the focus alone", async () => {
    mount()
    expect(fireEvent.mouseDown(button("menu"))).toBe(false)
    fireEvent.click(button("menu"))
    expect(dialog()).not.toBeNull()
    fireEvent.click(button("keepPlaying"))
    expect(dialog()).toBeNull()
    expect(document.activeElement).toBe(document.body)
  })

  it("gives the focus back to the button that opened it", async () => {
    mount()
    button("menu").focus()
    fireEvent.click(button("menu"))
    escape()
    expect(document.activeElement).toBe(button("menu"))
  })

  it("is walked through with the game's own keys", async () => {
    mount({ role: "guest" })
    escape()
    down = ["down"]
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(button("leaveGame")),
    )
    await pause()
    down = ["interact"]
    await vi.waitFor(() => expect(onLeave).toHaveBeenCalledOnce())
  })

  it("stays shut for an Escape that ends what is being written, as in Japanese", () => {
    mount()
    fireEvent.keyDown(window, { key: "Escape", isComposing: true })
    expect(dialog()).toBeNull()
  })

  it("is gone with the game, and lets go of the keys", async () => {
    const { unmount } = mount()
    escape()
    unmount()
    expect(onOpen).toHaveBeenLastCalledWith(false)
  })

  it("says that the game goes on, and how to play", () => {
    mount()
    escape()
    expect(screen.getByText("goesOn")).toBeDefined()
    expect(document.querySelectorAll(".how-to kbd").length).toBeGreaterThan(5)
  })

  it("leaves at once for a guest, who ends no game of another", () => {
    mount({ role: "guest" })
    escape()
    fireEvent.click(button("leaveGame"))
    expect(onLeave).toHaveBeenCalledOnce()
  })

  it("asks a host once, as it ends the game for both", async () => {
    mount()
    escape()
    fireEvent.click(button("leaveGame"))
    expect(onLeave).not.toHaveBeenCalled()
    expect(dialog()!.textContent).toMatch(/endsForBoth/)
    expect(document.activeElement).toBe(button("back"))
    // One step back, and not out of the menu
    escape()
    expect(document.activeElement).toBe(button("keepPlaying"))

    // A double click doesn't answer for them.
    const twice = [1, 2].map((detail) => ({ detail }))
    fireEvent.click(button("leaveGame"), twice[0])
    fireEvent.click(button("endGame"), twice[1])
    expect(onLeave).not.toHaveBeenCalled()
    fireEvent.click(button("endGame"), twice[0])
    expect(onLeave).toHaveBeenCalledOnce()
  })
})
