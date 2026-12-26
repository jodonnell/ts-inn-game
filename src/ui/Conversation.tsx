import {
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  type KeyboardEvent,
} from "react"
import type { Controls } from "@/src/session/controls"
import { canPutOff } from "@/src/sim/talking"
import type { Picture } from "@/src/render/gameView"
import {
  Floating,
  overPerson,
  overPhone,
  overPlace,
  sideAwayFrom,
} from "./Floating"
import { talkerOf } from "./hud/places"
import type { ToldHud } from "./hud/saying"
import type { Pictures } from "./pictures"
import type { Words } from "./words"

type ConversationProps = Readonly<{
  told: ToldHud
  words: Words
  controls: Controls
  /** Who answers: the answers are by their head. */
  playerId: string
  pictures: Pictures
}>

/**
 * The answers to what a guest says to the player, which is over the guest's
 * head, small beside the player's own on the side away from the guest and clear
 * of those words, each
 * with the number that picks it, and under them Q, for "I'll be right with
 * you", which is no answer and is never marked. There is no Q for the first guest, nor
 * on the phone, where the guest's words are over that. The keys go through the
 * controls, as they do for the rest of the game: see `cursor`.
 */
export const Conversation = ({
  told: { line, choices, other, prices, phone, at },
  words,
  controls,
  playerId,
  pictures,
}: ConversationProps) => {
  const headingId = useId()
  const by = useMemo(
    () => overPerson({ kind: "player", id: playerId }),
    [playerId],
  )
  /** The head of the guest they talk to, or of Sally or Lyle, or the phone: their words are over it. */
  const theirs = useMemo(
    () => (picture: Picture) => {
      if (phone) return overPhone(phone)(picture)
      if (at) return overPlace(at)(picture)
      const { current } = picture.frame
      const guest = current.players.find(({ id }) => id === playerId)?.talk
        ?.guest
      return guest ? overPerson(talkerOf(guest))(picture) : null
    },
    [phone, at, playerId],
  )
  /** Away from the guest. */
  const side = useMemo(
    () => (picture: Picture) => {
      const head = by(picture)
      return head ? sideAwayFrom(head, theirs(picture)) : "right"
    },
    [by, theirs],
  )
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
    <Floating pictures={pictures} by={by} side={side} below={theirs}>
      <section
        className="answers"
        aria-labelledby={headingId}
        // So that a click never gives a button focus, and with it later presses.
        onMouseDown={(event) => event.preventDefault()}
      >
        <h2 id={headingId}>{words.guest()}</h2>
        <ul ref={list} onKeyDown={confirmWithKey}>
          {choices.map((id, index) => (
            // By its place, so one that takes another's place keeps its focus.
            <li key={index}>
              <button
                type="button"
                ref={id === marked ? markedButton : null}
                aria-current={id === marked}
                aria-keyshortcuts={String(index + 1)}
                onPointerDown={() => controls.pointAt(id)}
                onPointerMove={() => controls.pointAt(id)}
                onFocus={() => controls.pointAt(id)}
                onClick={() => controls.choose(id)}
              >
                <kbd aria-hidden="true">{index + 1}</kbd>
                <span>{words.choice(id, other, prices?.[id])}</span>
              </button>
            </li>
          ))}
        </ul>
        {canPutOff({ line, choices }) && (
          <button
            type="button"
            className="later"
            aria-keyshortcuts="Q"
            onClick={() => controls.choose("rightWithYou")}
          >
            <kbd aria-hidden="true">Q</kbd>
            <span>{words.choice("rightWithYou", null)}</span>
          </button>
        )}
      </section>
    </Floating>
  )
}
