import { useState } from "react"
import {
  ARROWS,
  COLOURS,
  LONG,
  MOST_IN_PILE,
  SIGNS,
  type ClueKind,
  type Puzzle,
} from "@/src/game/sim/spotter/clues"
import { Clue, CLUE_NAMES } from "./Clue"

/*
 * Where the pilot notes down what the walker reads out. The keys fly the drone, so nothing is typed: a
 * click on what the walker says puts it in the next place. The four of both clues are right over each other, as
 * each two of them make a digit.
 */

/** All that such a clue can be made of, by what the puzzle calls it. */
const ALL: Readonly<Record<ClueKind, readonly number[]>> = {
  signs: SIGNS.map((_, i) => i),
  colours: COLOURS.map((_, i) => i),
  piles: Array.from({ length: MOST_IN_PILE }, (_, i) => i + 1),
  arrows: ARROWS.map((_, i) => i),
}
const nameOf = (kind: ClueKind, value: number): string => {
  if (kind === "signs") return SIGNS[value]
  if (kind === "colours") return COLOURS[value]
  return kind === "piles" ? `${value} in a pile` : ARROWS[value]
}

type Row = readonly (number | null)[]
const EMPTY: Row = Array.from({ length: LONG }, () => null)

/** Keeps the keys for flying. */
const keepsKeys = {
  onMouseDown: (event: Readonly<{ preventDefault: () => void }>) =>
    event.preventDefault(),
}

const Choices = ({
  kind,
  isFull,
  onNote,
}: Readonly<{
  kind: ClueKind
  isFull: boolean
  onNote: (value: number) => void
}>) => (
  <div className="note-choices" role="group" aria-label={CLUE_NAMES[kind]}>
    {ALL[kind].map((value) => (
      <button
        type="button"
        key={value}
        aria-label={`Note ${nameOf(kind, value)}`}
        disabled={isFull}
        {...keepsKeys}
        onClick={() => onNote(value)}
      >
        <Clue {...{ kind, value }} />
      </button>
    ))}
  </div>
)

const Noted = ({
  kind,
  row,
  onClear,
}: Readonly<{
  kind: ClueKind
  row: Row
  onClear: (at: number) => void
}>) => (
  <ol className="note-row" aria-label={`${CLUE_NAMES[kind]}, noted`}>
    {row.map((value, i) => (
      <li key={i}>
        {value === null ? (
          <span role="img" aria-label="Empty" />
        ) : (
          <button
            type="button"
            aria-label={`Clear ${nameOf(kind, value)}`}
            {...keepsKeys}
            onClick={() => onClear(i)}
          >
            <Clue {...{ kind, value }} />
          </button>
        )}
      </li>
    ))}
  </ol>
)

export const Notes = ({
  kinds,
  friend,
}: Pick<Puzzle, "kinds"> & Readonly<{ friend: string }>) => {
  const [rows, setRows] = useState<readonly [Row, Row]>([EMPTY, EMPTY])
  const put = (which: 0 | 1, at: number, value: number | null) => {
    const row = rows[which].with(at, value)
    setRows(which === 0 ? [row, rows[1]] : [rows[0], row])
  }
  const choices = (which: 0 | 1) => {
    const next = rows[which].indexOf(null)
    return (
      <Choices
        kind={kinds[which]}
        isFull={next < 0}
        onNote={(value) => next >= 0 && put(which, next, value)}
      />
    )
  }
  const noted = (which: 0 | 1) => (
    <Noted
      kind={kinds[which]}
      row={rows[which]}
      onClear={(at) => put(which, at, null)}
    />
  )
  return (
    <section className="pilot-notes" aria-label="Your notes">
      <h2>NOTES</h2>
      <p>Click what {friend} sees, from left to right.</p>
      {choices(0)}
      {noted(0)}
      {noted(1)}
      {choices(1)}
      <p>Click a note to delete it.</p>
    </section>
  )
}
