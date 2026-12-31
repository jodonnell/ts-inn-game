import { useSyncExternalStore } from "react"
import type { MenuWords } from "./menuWords"

const watch = (listener: () => void) => {
  document.addEventListener("fullscreenchange", listener)
  return () => document.removeEventListener("fullscreenchange", listener)
}
const isFull = () => Boolean(document.fullscreenElement)

/** Only some browsers have it, such as Chrome. */
type WithKeyboard = Navigator &
  Readonly<{ keyboard?: { lock?: (codes: string[]) => Promise<void> } }>

const toggle = async () => {
  try {
    if (isFull()) return await document.exitFullscreen()
    // The whole page, as the menus and the words lie over the game.
    await document.documentElement.requestFullscreen()
    // Escape opens the menu then too. Held down, it still leaves the full screen.
    // The browser forgets this as it does.
    await (navigator as WithKeyboard).keyboard?.lock?.(["Escape"])
  } catch {
    // A browser may refuse, as for a gamepad's press. Then all stays as it is.
  }
}

/** Fills the screen with the game, and goes back, where the browser can. */
export const FullScreen = ({ words }: Readonly<{ words: MenuWords }>) => {
  const isOn = useSyncExternalStore(watch, isFull)
  if (!document.fullscreenEnabled) return null
  const name = words.menu(isOn ? "leaveFullScreen" : "fullScreen")
  const onClick = () => void toggle()
  return (
    <button type="button" onClick={onClick}>
      {name}
    </button>
  )
}
