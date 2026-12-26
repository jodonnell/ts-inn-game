import {
  useEffect,
  useLayoutEffect,
  useRef,
  type KeyboardEvent as KeyPress,
  type MouseEvent as Click,
  type RefObject,
  type SyntheticEvent,
} from "react"
import type { MenuControls } from "@/src/shared/session/devices"

type Screen = RefObject<HTMLElement | null>

const FIELDS = "button:not(:disabled), input:not([hidden])"

/**
 * Has the game's own controls work a screen of buttons, so that a gamepad does
 * too: up and down go from one to the next, interact presses it, and a gamepad's
 * B goes back.
 */
export const useMenuKeys = (
  screen: Screen,
  controls: MenuControls,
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
    const onKeyDown = ({ key, repeat, isComposing }: KeyboardEvent) => {
      if (key === "Escape" && !repeat && !isComposing) return onBack()
      // The controls have heard of the key by now. Safari may allow sound only
      // within the press itself, so this doesn't wait for the next frame.
      look()
    }
    window.addEventListener("keydown", onKeyDown)
    const stop = controls.watchPresses((action) => {
      if (action === "back") onBack()
    })
    return () => {
      cancelAnimationFrame(nextFrame)
      stop()
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [screen, controls, onBack])

const ignore = (event: SyntheticEvent) => {
  event.preventDefault()
  event.stopPropagation()
}

/** On a button that is to be pressed again and again in no time, such as one that turns a page. */
export const MANY_PRESSES = { "data-many-presses": true }

/**
 * Has a screen take each press once. The second click of a double click, or
 * Enter held down, would press whatever the first one brought up in the same
 * place.
 */
export const ONE_PRESS = {
  onClickCapture(event: Click) {
    const target = event.target as Element
    if (event.detail > 1 && !target.closest("[data-many-presses]"))
      ignore(event)
  },
  onKeyDownCapture(event: KeyPress) {
    if (event.key === "Enter" && event.repeat) ignore(event)
  },
  // So that a click beside a button doesn't take the focus from it.
  onMouseDown(event: Click) {
    const isText = (event.target as Element).closest("input, label, .code")
    if (!isText) event.preventDefault()
  },
}

/**
 * Gives the focus back to what had it, once whatever calls this is gone. Call it
 * before `useScreenFocus`, which takes it.
 */
export const useFocusBack = () => {
  const before = useRef<Element | null>(null)
  useLayoutEffect(() => {
    before.current = document.activeElement
  }, [])
  // Only once the screen is as it will be: what is still inert can't have it.
  useEffect(
    () => () => {
      if (before.current instanceof HTMLElement) before.current.focus()
    },
    [],
  )
}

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
