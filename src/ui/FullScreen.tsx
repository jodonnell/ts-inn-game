import { useSyncExternalStore } from "react"
import type { MenuWords } from "@/src/shared/ui/menuWords"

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

/** The corners of a screen, which point outwards, or inwards to go back. */
const Corners = ({ isOn }: Readonly<{ isOn: boolean }>) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path
      d={
        isOn
          ? "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"
          : "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"
      }
    />
  </svg>
)

type FullScreenProps = Readonly<{
  words: MenuWords
  /** As a picture in the corner, for a screen with no room for another row. */
  inCorner?: boolean
}>

/** Fills the screen with the game, and goes back, where the browser can. */
export const FullScreen = ({ words, inCorner = false }: FullScreenProps) => {
  const isOn = useSyncExternalStore(watch, isFull)
  if (!document.fullscreenEnabled) return null
  const name = words.menu(isOn ? "leaveFullScreen" : "fullScreen")
  const onClick = () => void toggle()
  if (!inCorner)
    return (
      <button type="button" onClick={onClick}>
        {name}
      </button>
    )
  return (
    <button
      type="button"
      className="full-screen"
      aria-label={name}
      title={name}
      onClick={onClick}
    >
      <Corners isOn={isOn} />
    </button>
  )
}
