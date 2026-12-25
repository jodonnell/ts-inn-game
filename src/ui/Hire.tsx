import { useId, useLayoutEffect, useRef, useSyncExternalStore } from "react"
import type { Controls } from "@/src/session/controls"
import type { HireHud } from "./hud/evening"
import type { Words } from "./words"

/** A broom across a hammer. */
const Tools = () => (
  <svg viewBox="0 0 110 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path d="M94 12L46 66" stroke="#2b1a12" strokeWidth="13" />
      <path d="M94 12L46 66" stroke="#c08a4a" strokeWidth="6" />
      <path d="M52 56L64 68L36 102L10 80Z" fill="#f0be57" strokeWidth="5" />
      <path d="M44 72L24 90M52 78L36 96" stroke="#b97a26" strokeWidth="4" />
      <path d="M28 30L88 94" stroke="#2b1a12" strokeWidth="15" />
      <path d="M28 30L88 94" stroke="#85262c" strokeWidth="7" />
      <path d="M8 34L36 8L48 20L22 46Z" fill="#b9b2a4" strokeWidth="5" />
    </g>
  </svg>
)

type HireProps = Readonly<{
  hire: HireHud
  words: Words
  controls: Controls
}>

/**
 * The card of who is for hire, stuck beside the sign of the shop or under it. Picking him
 * is like picking anything there: see shop.ts in src/sim/.
 */
export const Hire = ({ hire, words, controls }: HireProps) => {
  const { id, isAgreed, canHire, perDay } = hire
  const cursor = useSyncExternalStore(controls.watchCursor, controls.cursor)
  const isMarked = cursor === id
  const button = useRef<HTMLButtonElement>(null)
  // The one with the focus is always the marked one.
  useLayoutEffect(() => {
    if (isMarked) button.current?.focus()
  }, [isMarked])
  const name = useId()
  const label = isAgreed ? words.lyle("letGo") : words.aDay(perDay)
  return (
    <div className="hire" role="group" aria-labelledby={name}>
      <Tools />
      <h3 id={name}>{words.lyle("name")}</h3>
      <p>{isAgreed ? words.untilLetGo(perDay) : words.lyle("about")}</p>
      <button
        ref={button}
        type="button"
        aria-label={`${words.lyle("name")}, ${label}`}
        aria-disabled={!canHire}
        onFocus={() => controls.pointAt(id)}
        onClick={canHire ? () => controls.choose(id) : undefined}
      >
        {label}
      </button>
    </div>
  )
}
