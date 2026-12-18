import {
  useId,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type KeyboardEvent,
} from "react"
import type { Controls } from "@/src/session/controls"
import { DIALOGUE, type LineId } from "@/src/sim/dialogue"
import type { Words } from "./words"

type ConversationProps = Readonly<{
  line: LineId
  words: Words
  controls: Controls
}>

/**
 * What a guest says to the player, and the answers to pick from. The keys go
 * through the controls, as they do for the rest of the game: see `cursor`.
 */
export const Conversation = ({ line, words, controls }: ConversationProps) => {
  const headingId = useId()
  const { choices } = DIALOGUE[line]
  const cursor = useSyncExternalStore(controls.watchCursor, controls.cursor)
  // The cursor is there from the game's next step on.
  const marked = cursor ?? choices[0]?.id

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
      <p>{words.line(line)}</p>
      {choices.length > 0 ? (
        <ul ref={list} onKeyDown={confirmWithKey}>
          {choices.map(({ id }) => (
            <li key={id}>
              <button
                type="button"
                ref={id === marked ? markedButton : null}
                aria-current={id === marked}
                onPointerDown={() => controls.pointAt(id)}
                onPointerMove={() => controls.pointAt(id)}
                onFocus={() => controls.pointAt(id)}
                onClick={() => controls.choose(id)}
              >
                <kbd aria-hidden>E</kbd>
                <span>{words.choice(id)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <button type="button" className="go-on" onClick={controls.goOn}>
          <kbd aria-hidden>E</kbd>
          <span>{words.goOn()}</span>
        </button>
      )}
    </section>
  )
}
