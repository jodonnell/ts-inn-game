import { useCallback, useEffect, useId, useRef, useState } from "react"
import type { MenuControls } from "@/src/shared/session/devices"
import { MUSIC_SETTINGS, type MusicSetting } from "@/src/shared/session/memory"
import { FullScreen } from "./FullScreen"
import { HowToPlay } from "./HowToPlay"
import { ONE_PRESS, useMenuKeys, useScreenFocus } from "./menuKeys"
import type { MenuWordId, MenuWords } from "./menuWords"

/** What the menu over a game can do. */
export type GameMenuOptions = Readonly<{
  /** Alone, the game is paused meanwhile. A host who leaves ends it for both. */
  role: "alone" | "host" | "guest"
  /** Whether it can be gone on with later. If it is missing, it can't. */
  isSaved?: boolean
  /** Leaves for the first screen. Windows with a seat have none. */
  onLeave: (() => void) | null
  /** Called as it opens and closes. It stays the same for as long as the game. */
  onOpen: (isOpen: boolean) => void
  /** How loud the music is, and what is told of another choice. */
  music?: Readonly<{
    setting: () => MusicSetting
    set: (setting: MusicSetting) => void
  }>
}>

const MUSIC_WORDS = {
  ...{ on: "musicOn", quiet: "musicQuiet", off: "musicOff" },
} as const satisfies Record<MusicSetting, MenuWordId>

/** Says how loud the music is, and goes on to the next choice when pressed. */
const MusicButton = ({
  words,
  music: { setting, set },
}: Readonly<{
  words: MenuWords
  music: NonNullable<GameMenuOptions["music"]>
}>) => {
  const [now, setNow] = useState(setting)
  const change = () => {
    const next = (MUSIC_SETTINGS.indexOf(now) + 1) % MUSIC_SETTINGS.length
    setNow(MUSIC_SETTINGS[next])
    set(MUSIC_SETTINGS[next])
  }
  return (
    <button type="button" onClick={change}>
      {words.menu(MUSIC_WORDS[now])}
    </button>
  )
}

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
  isLost: boolean
  onClose: () => void
}>

/** The menu over a running game: to play on, see the keys, or leave. */
export const GameMenu = ({
  words,
  controls,
  menu: { role, isSaved, onLeave, music },
  isLost,
  onClose,
}: GameMenuProps) => {
  const [isAsking, setIsAsking] = useState(false)
  const screen = useRef<HTMLDivElement>(null)
  const title = useId()
  const goBack = useCallback(
    () => (isAsking ? setIsAsking(false) : onClose()),
    [isAsking, onClose],
  )
  const paused = isSaved ? "paused" : "pausedUnsaved"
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
          <p>{words.menu(isSaved ? "stopsForBoth" : "endsForBoth")}</p>
          <div className="ways">
            <button type="button" data-focus onClick={goBack}>
              {words.menu("back")}
            </button>
            <button type="button" onClick={onLeave ?? undefined}>
              {words.menu(isSaved ? "leaveGame" : "endGame")}
            </button>
          </div>
        </>
      ) : (
        <>
          <h1 id={title}>{words.menu("menu")}</h1>
          <p aria-live="polite">
            {isLost
              ? words.lost()
              : words.menu(role === "alone" ? paused : "goesOn")}
          </p>
          <div className="ways">
            <button type="button" data-focus onClick={onClose}>
              {words.menu("keepPlaying")}
            </button>
            {music && <MusicButton words={words} music={music} />}
            {onLeave && (
              <button
                type="button"
                onClick={role === "host" ? () => setIsAsking(true) : onLeave}
              >
                {words.menu("leaveGame")}
              </button>
            )}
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
