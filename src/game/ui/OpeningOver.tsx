import {
  useMemo,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react"
import { OPENING, TOWN_CONFIG } from "@/src/game/sim/config"
import type { OpeningAct } from "@/src/game/sim/openingActs"
import { GAME_NAME } from "@/src/ui/gameName"
import type { Locale } from "@/src/shared/ui/locale"
import { townWordsOf } from "@/src/outside/town/ui/townWords"
import type { OpeningHud } from "./openingHud"
import { OPENING_WORDS, type OpeningWords } from "./openingWords"
import "./opening.css"

/** What the opening tells of itself, at the inn as out in the street. */
export type OpeningShown = Readonly<{
  watch: (listener: () => void) => () => void
  /** It is null where there is none. */
  now: () => OpeningHud | null
  /** For how many steps they have been at this part of it. */
  since: () => number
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
  skip: NonNullable<OpeningHud["skip"]>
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

const secondsOf = (steps: number) =>
  `${(steps || 0) / TOWN_CONFIG.stepsPerSecond}s`

/** So many steps the lids may be off the game before they are set right. */
const MAY_BE_OFF = 8

/**
 * How far the opening was as the lids came, by where it is now: on a slow computer the game
 * takes longer than they would, and they are to wait for it.
 */
const lagOf = ({ since }: OpeningShown) => {
  const from = performance.now()
  let last = since()
  return () => {
    const steps =
      ((performance.now() - from) / 1000) * TOWN_CONFIG.stepsPerSecond
    const now = since() - steps
    if (Math.abs(now - last) > MAY_BE_OFF) last = now
    return last
  }
}

/**
 * Two lids over the picture, which open, close and open again. They may come late, as after
 * the menu was open: then they go on from where they are by now.
 */
const Eyes = ({ shown }: Readonly<{ shown: OpeningShown }>) => {
  const [behind] = useState(() => lagOf(shown))
  const gone = useSyncExternalStore(shown.watch, behind)
  const times = {
    "--wakes": secondsOf(OPENING.wakes),
    "--gone": secondsOf(-gone),
  }
  return (
    <div className="opening-eyes" aria-hidden style={times as CSSProperties}>
      <i />
      <i />
    </div>
  )
}

/** The name of the game over the sign, and the black after it. */
const Title = ({
  title,
}: Readonly<{ title: NonNullable<OpeningHud["title"]> }>) => (
  <div className="opening-title">
    {title !== "comes" && <h1>{GAME_NAME}</h1>}
    {title === "fades" && <i aria-hidden />}
  </div>
)

/** What is said while nothing is to be done: that one waits, or where to go. */
const saysOf = (locale: Locale, { waits, astray }: OpeningHud) => {
  if (!waits) return astray && OPENING_WORDS[locale].astray[astray]
  const { waitsForFriend, friendWaits } = townWordsOf(locale)
  return (waits.isOwn ? waitsForFriend : friendWaits)(waits.seconds)
}

const promptOf = (words: OpeningWords, act: OpeningAct) =>
  act.kind === "take" ? words.take[act.what] : words[act.kind]

export const OpeningOver = ({
  hud,
  shown,
  locale,
}: Readonly<{ hud: OpeningHud; shown: OpeningShown; locale: Locale }>) => (
  <div className="opening-over">
    {hud.areEyesOpening && <Eyes shown={shown} />}
    {hud.prompt ? (
      <p className="opening-prompt" aria-live="polite">
        <kbd>E</kbd> {promptOf(OPENING_WORDS[locale], hud.prompt)}
      </p>
    ) : (
      saysOf(locale, hud) && (
        <p className="opening-prompt says" aria-live="polite">
          {saysOf(locale, hud)}
        </p>
      )
    )}
    {hud.title && <Title title={hud.title} />}
    {hud.skip && <Skip {...{ skip: hud.skip, shown, locale }} />}
  </div>
)
