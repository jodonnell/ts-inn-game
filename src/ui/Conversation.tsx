import {
  useId,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type KeyboardEvent,
} from "react"
import type { Controls } from "@/src/session/controls"
import type { ToldHud } from "./hud"
import type { Words } from "./words"

type ConversationProps = Readonly<{
  told: ToldHud
  words: Words
  controls: Controls
}>

/**
 * What a guest says to the player, and the answers to pick from. The keys go
 * through the controls, as they do for the rest of the game: see `cursor`.
 */
export const Conversation = ({
  told: { line, choices, about, other },
  words,
  controls,
}: ConversationProps) => {
  const headingId = useId()
  const cursor = useSyncExternalStore(controls.watchCursor, controls.cursor)
  // The cursor follows with the game's next step.
  const marked = choices.find((id) => id === cursor) ?? choices[0]

  const list = useRef<HTMLUListElement>(null)
  const markedButton = useRef<HTMLButtonElement>(null)
  // For someone who uses Tab: the choice with focus is always the marked one.
  useLayoutEffect(() => {
    if (list.current?.contains(document.activeElement)) {
      markedButton.current?.focus()
    }
  })
  /** Instead of the click a browser makes, which skips the keys before it. */
  const confirmWithKey = (event: KeyboardEvent) => {
    if (event.key !== "Enter" && event.key !== " ") return
    event.preventDefault()
    if (!event.repeat) controls.confirm()
  }

  return (
    <section
      className="conversation note"
      aria-labelledby={headingId}
      // So that a click never gives a button focus, and with it later presses.
      onMouseDown={(event) => event.preventDefault()}
    >
      <h2 id={headingId}>{words.guest()}</h2>
      <p>{words.line(line, about)}</p>
      {choices.length > 0 ? (
        <ul ref={list} onKeyDown={confirmWithKey}>
          {choices.map((id, index) => (
            // By its place, so one that takes another's place keeps its focus.
            <li key={index}>
              <button
                type="button"
                ref={id === marked ? markedButton : null}
                aria-current={id === marked}
                onPointerDown={() => controls.pointAt(id)}
                onPointerMove={() => controls.pointAt(id)}
                onFocus={() => controls.pointAt(id)}
                onClick={() => controls.choose(id)}
              >
                {words.choice(id, other)}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <button type="button" className="go-on" onClick={controls.goOn}>
          {words.goOn()}
        </button>
      )}
    </section>
  )
}
