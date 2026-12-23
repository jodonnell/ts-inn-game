import { useSyncExternalStore } from "react"
import type { Words } from "./words"

const watch = (listener: () => void) => {
  document.addEventListener("fullscreenchange", listener)
  return () => document.removeEventListener("fullscreenchange", listener)
}
const isFull = () => Boolean(document.fullscreenElement)

const toggle = async () => {
  try {
    if (isFull()) await document.exitFullscreen()
    // The whole page, as the menus and the words lie over the game.
    else await document.documentElement.requestFullscreen()
  } catch {
    // A browser may refuse, as for a gamepad's press. Then all stays as it is.
  }
}

/** Fills the screen with the game, and goes back, where the browser can. */
export const FullScreen = ({ words }: Readonly<{ words: Words }>) => {
  const isOn = useSyncExternalStore(watch, isFull)
  if (!document.fullscreenEnabled) return null
  return (
    <button type="button" onClick={() => void toggle()}>
      {words.menu(isOn ? "leaveFullScreen" : "fullScreen")}
    </button>
  )
}
