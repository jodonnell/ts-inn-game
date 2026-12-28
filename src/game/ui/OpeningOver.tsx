import { useMemo, useSyncExternalStore, type CSSProperties } from "react"
import { OPENING, TOWN_CONFIG } from "@/src/game/sim/config"
import type { Locale } from "@/src/shared/ui/locale"
import type { OpeningHud } from "./openingHud"
import { OPENING_WORDS } from "./openingWords"
import "./opening.css"

/** What the opening tells of itself, at the inn as out in the street. */
export type OpeningShown = Readonly<{
  watch: (listener: () => void) => () => void
  /** It is null where there is none. */
  now: () => OpeningHud | null
  /** How much of the time the key to skip it has been held for, from 0 to 1. */
  held: () => number
}>

/** Gives the same object for as long as nothing in it is new. */
const steady = <T,>(read: () => T): (() => T) => {
  let last: Readonly<{ value: T; text: string }> | undefined
  return () => {
    const value = read()
    const text = JSON.stringify(value)
    if (last?.text !== text) last = { value, text }
    return last.value
  }
}

const nothing = () => () => {}

/** What the opening shows now, or null in any game without one. */
export const useOpening = (shown: OpeningShown | undefined) => {
  const read = useMemo(() => steady(() => shown?.now() ?? null), [shown])
  return useSyncExternalStore(shown?.watch ?? nothing, read)
}

/** How it is skipped, in a corner, and how long the key is still to be held. */
const Skip = ({
  skip,
  shown,
  locale,
}: Readonly<{
  skip: OpeningHud["skip"]
  shown: OpeningShown
  locale: Locale
}>) => {
  const held = useSyncExternalStore(shown.watch, shown.held)
  const words = OPENING_WORDS[locale]
  return (
    <p className="opening-skip" style={{ "--held": held } as CSSProperties}>
      {skip !== "waits" && (
        <>
          {words.hold} <kbd>X</kbd> {words.or} <kbd>Y</kbd>{" "}
        </>
      )}
      <span>{words.skip[skip]}</span>
    </p>
  )
}

/** Two lids over the picture, which open, close and open again. */
const Eyes = () => (
  <div
    className="opening-eyes"
    aria-hidden
    style={
      {
        "--wakes": `${OPENING.wakes / TOWN_CONFIG.stepsPerSecond}s`,
      } as CSSProperties
    }
  >
    <i />
    <i />
  </div>
)

export const OpeningOver = ({
  hud,
  shown,
  locale,
}: Readonly<{ hud: OpeningHud; shown: OpeningShown; locale: Locale }>) => (
  <div className="opening-over">
    {hud.areEyesOpening && <Eyes />}
    {hud.prompt ? (
      <p className="opening-prompt" aria-live="polite">
        <kbd>E</kbd> {OPENING_WORDS[locale].take[hud.prompt.what]}
      </p>
    ) : (
      hud.astray && (
        <p className="opening-prompt says" aria-live="polite">
          {OPENING_WORDS[locale].astray[hud.astray]}
        </p>
      )
    )}
    <Skip {...{ skip: hud.skip, shown, locale }} />
  </div>
)
