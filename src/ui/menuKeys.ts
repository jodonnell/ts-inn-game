import { useEffect, useLayoutEffect, type RefObject } from "react"
import type { Controls } from "@/src/session/controls"

type Screen = RefObject<HTMLElement | null>

const FIELDS = "button:not(:disabled), input"

/**
 * Has the game's own controls work a screen of buttons, so that a gamepad does
 * too: up and down go from one to the next, and interact presses it.
 */
export const useMenuKeys = (
  screen: Screen,
  controls: Controls,
  onBack: () => void,
) =>
  useEffect(() => {
    // What is still down led here, and is meant for nothing else.
    controls.release()
    let nextFrame = 0
    let before = 0
    const look = () => {
      controls.update()
      const { moveX, moveY, interactPressed } = controls.takeInput(null)
      // On the map, down the screen is along both.
      const way = Math.sign(moveX + moveY)
      const all = [
        ...(screen.current?.querySelectorAll<HTMLElement>(FIELDS) ?? []),
      ]
      const at = all.findIndex((each) => each === document.activeElement)
      if (way !== 0 && way !== before) {
        const next = at < 0 ? 0 : (at + way + all.length) % all.length
        all[next]?.focus()
      }
      before = way
      if (interactPressed) all[at]?.click()
    }
    // A gamepad doesn't tell of its presses.
    const onFrame = () => {
      nextFrame = requestAnimationFrame(onFrame)
      look()
    }
    nextFrame = requestAnimationFrame(onFrame)
    const onKeyDown = ({ key, isComposing }: KeyboardEvent) => {
      if (key === "Escape" && !isComposing) return onBack()
      // The controls have heard of the key by now. Safari may allow sound only
      // within the press itself, so this doesn't wait for the next frame.
      look()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => {
      cancelAnimationFrame(nextFrame)
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [screen, controls, onBack])

/**
 * Puts the focus where a screen says with `data-focus`, or on its heading, as
 * the screen comes. Later on it only does so if what had the focus is gone.
 */
export const useScreenFocus = (screen: Screen, name: string) => {
  const focusFirst = () => {
    const first =
      screen.current?.querySelector<HTMLElement>("[data-focus]") ??
      screen.current?.querySelector<HTMLElement>("h1")
    first?.focus()
  }
  useLayoutEffect(focusFirst, [screen, name])
  useLayoutEffect(() => {
    const { activeElement } = document
    const isGone = activeElement === document.body || activeElement === null
    if (isGone || activeElement.matches(":disabled")) focusFirst()
  })
}
