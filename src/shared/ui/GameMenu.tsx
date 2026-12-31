import { useCallback, useEffect, useId, useRef, useState } from "react"
import type { MenuControls } from "@/src/shared/session/devices"
import { FullScreen } from "./FullScreen"
import { HowToPlay } from "./HowToPlay"
import { ONE_PRESS, useMenuKeys, useScreenFocus } from "./menuKeys"
import type { MenuWords } from "./menuWords"

/** What the menu over a game can do. */
export type GameMenuOptions = Readonly<{
  /** A host who leaves ends it for both. */
  role: "host" | "guest"
  /** Leaves for the first screen. */
  onLeave: () => void
  /** Called as it opens and closes. It stays the same for as long as the game. */
  onOpen: (isOpen: boolean) => void
}>

/**
 * Whether the menu is open, and what opens it: Escape and a gamepad's Start too,
 * where nothing else is going on.
 */
export const useGameMenu = (
  menu: GameMenuOptions | undefined,
  { watchPresses }: MenuControls,
  canOpen: boolean,
) => {
  const [isOpen, setIsOpen] = useState(false)
  const focusBefore = useRef<Element | null>(null)
  const onOpen = menu?.onOpen
  const open = useCallback(() => {
    focusBefore.current = document.activeElement
    setIsOpen(true)
  }, [])
  useEffect(() => {
    if (!canOpen || isOpen) return
    const onKeyDown = ({ key, repeat, isComposing }: KeyboardEvent) => {
      if (key === "Escape" && !repeat && !isComposing) open()
    }
    window.addEventListener("keydown", onKeyDown)
    const stop = watchPresses((action) => {
      if (action === "menu") open()
    })
    return () => {
      window.removeEventListener("keydown", onKeyDown)
      stop()
    }
  }, [canOpen, isOpen, open, watchPresses])
  useEffect(() => {
    if (!isOpen) return
    onOpen?.(true)
    return () => {
      onOpen?.(false)
      const { current } = focusBefore
      if (current instanceof HTMLElement) current.focus()
    }
  }, [isOpen, onOpen])
  return { isOpen, open, close: useCallback(() => setIsOpen(false), []) }
}

type GameMenuProps = Readonly<{
  words: MenuWords
  controls: MenuControls
  menu: GameMenuOptions
  onClose: () => void
}>

/** The menu over a running game: to play on, see the keys, or leave. */
export const GameMenu = ({
  words,
  controls,
  menu: { role, onLeave },
  onClose,
}: GameMenuProps) => {
  const [isAsking, setIsAsking] = useState(false)
  const screen = useRef<HTMLDivElement>(null)
  const title = useId()
  const goBack = useCallback(
    () => (isAsking ? setIsAsking(false) : onClose()),
    [isAsking, onClose],
  )
  useMenuKeys(screen, controls, goBack)
  useEffect(
    () =>
      controls.watchPresses((action) => {
        if (action === "menu") onClose()
      }),
    [controls, onClose],
  )
  useScreenFocus(screen, isAsking ? "asking" : "menu")
  return (
    <div
      ref={screen}
      className="start over-game"
      role="dialog"
      aria-modal="true"
      aria-labelledby={title}
      {...ONE_PRESS}
    >
      {isAsking ? (
        <>
          <h1 id={title}>{words.menu("leaveGame")}</h1>
          <p>{words.menu("endsForBoth")}</p>
          <div className="ways">
            <button type="button" data-focus onClick={goBack}>
              {words.menu("back")}
            </button>
            <button type="button" onClick={onLeave}>
              {words.menu("endGame")}
            </button>
          </div>
        </>
      ) : (
        <>
          <h1 id={title}>{words.menu("menu")}</h1>
          <p aria-live="polite">{words.menu("goesOn")}</p>
          <div className="ways">
            <button type="button" data-focus onClick={onClose}>
              {words.menu("keepPlaying")}
            </button>
            <button
              type="button"
              onClick={role === "host" ? () => setIsAsking(true) : onLeave}
            >
              {words.menu("leaveGame")}
            </button>
          </div>
          <div className="moves">
            <FullScreen words={words} />
          </div>
          <HowToPlay words={words} />
        </>
      )}
    </div>
  )
}
