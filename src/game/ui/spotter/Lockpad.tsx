import { useEffect, useRef, useState, type ReactNode } from "react"
import { ARROW_MARKS, SIGN_MARKS } from "@/src/game/render/spotter/marks"
import {
  ARROWS,
  BOARD,
  COLOURS,
  LONG,
  MOST_IN_PILE,
  pairOf,
  placeOfSign,
  SIGNS,
  WALK,
  type ClueKind,
  type PairId,
  type Puzzle,
} from "@/src/game/sim/spotter/clues"
import { codeChoice, type Lock } from "@/src/game/sim/spotter/lock"
import { NAMES } from "@/src/game/sim/spotter/places"
import { BLOCKS } from "@/src/outside/town/sim/map/twisted"

/*
 * The lock of the diner's door, at the pilot's desk: a keypad, and what makes a code of the two clues that
 * the walker sees out there. That is something else for each two kinds of them: see clues.ts.
 */

const Mark = ({ name, mark }: Readonly<{ name: string; mark: string }>) => (
  <svg className="lock-sign" viewBox="0 0 24 24" role="img" aria-label={name}>
    <path d={mark} />
  </svg>
)
const Sign = ({ sign }: Readonly<{ sign: number }>) => (
  <Mark name={SIGNS[sign]} mark={SIGN_MARKS[SIGNS[sign]]} />
)
const Colour = ({ colour }: Readonly<{ colour: number }>) => (
  <i
    className={`lock-colour ${COLOURS[colour]}`}
    role="img"
    aria-label={COLOURS[colour]}
  />
)
const Clue = ({ kind, value }: Readonly<{ kind: ClueKind; value: number }>) => {
  if (kind === "signs") return <Sign sign={value} />
  if (kind === "colours") return <Colour colour={value} />
  if (kind === "piles") return <b>{value}</b>
  return <Mark name={ARROWS[value]} mark={ARROW_MARKS[ARROWS[value]]} />
}

const CLUE_NAMES: Readonly<Record<ClueKind, string>> = {
  ...{ signs: "Signs", colours: "Coloured boxes" },
  ...{ piles: "Piles of crates", arrows: "Arrows" },
}

/** What a helper has read out there, as they can't say it. */
const Read = ({ lock: { boards, puzzle } }: Readonly<{ lock: Lock }>) =>
  puzzle.kinds.map(
    (kind, i) =>
      boards[i].isRead && (
        <ul
          key={kind}
          className="lock-row"
          aria-label={`${CLUE_NAMES[kind]} that were read`}
        >
          {puzzle.shows[i].map((value, n) => (
            <li key={n}>
              <Clue {...{ kind, value }} />
            </li>
          ))}
        </ul>
      ),
  )

type Table = Readonly<{ table: Puzzle["table"] }>
/** A row for each of these, with as many digits as there are heads. */
const Rows = ({
  table,
  rows,
  heads,
}: Table &
  Readonly<{ rows: readonly ReactNode[]; heads: readonly ReactNode[] }>) => (
  <table>
    {heads.length > 1 && (
      <thead>
        <tr>
          <th aria-hidden="true" />
          {heads.map((each, i) => (
            <th key={i} scope="col">
              {each}
            </th>
          ))}
        </tr>
      </thead>
    )}
    <tbody>
      {rows.map((each, row) => (
        <tr key={row}>
          <th scope="row">{each}</th>
          {heads.map((_, i) => (
            <td key={i}>{table[row * heads.length + i]}</td>
          ))}
        </tr>
      ))}
    </tbody>
  </table>
)
/** A board of digits, with something under some of them. */
const Board = ({
  table,
  width,
  under,
}: Table &
  Readonly<{ width: number; under: (x: number, y: number) => ReactNode }>) => (
  <table className="lock-board">
    <tbody>
      {Array.from({ length: table.length / width }, (_, y) => (
        <tr key={y}>
          {Array.from({ length: width }, (__, x) => (
            <td key={x}>
              {under(x, y)}
              <span>{table[y * width + x]}</span>
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  </table>
)
const SIGN_ROWS = SIGNS.map((each, i) => <Sign key={each} sign={i} />)
const COLOUR_ROWS = COLOURS.map((each, i) => <Colour key={each} colour={i} />)

/** What the pilot makes a digit with, for each pair of clues, and how. */
const AIDS: Readonly<
  Record<PairId, Readonly<{ how: string; Aid: (props: Table) => ReactNode }>>
> = {
  "signs colours": {
    how: "Each sign, in its colour.",
    Aid: ({ table }) => (
      <Rows {...{ table, rows: SIGN_ROWS, heads: COLOUR_ROWS }} />
    ),
  },
  "signs piles": {
    how: "What each sign is worth, plus its pile.",
    Aid: ({ table }) => <Rows {...{ table, rows: SIGN_ROWS, heads: [null] }} />,
  },
  "signs arrows": {
    how: "From each sign, one step along its arrow.",
    Aid: ({ table }) => (
      <Board
        {...{ table, width: BOARD.width }}
        under={(x, y) => {
          const sign = SIGNS.findIndex((_, i) => {
            const at = placeOfSign(i)
            return at.x === x && at.y === y
          })
          return sign >= 0 && <Sign sign={sign} />
        }}
      />
    ),
  },
  "colours piles": {
    how: "Each colour, as far along as its pile is high.",
    Aid: ({ table }) => (
      <Rows
        {...{ table, rows: COLOUR_ROWS }}
        heads={Array.from({ length: MOST_IN_PILE }, (_, i) => `×${i + 1}`)}
      />
    ),
  },
  "colours arrows": {
    how: "Each colour's dial, where its arrow points.",
    Aid: ({ table }) => (
      <div className="lock-dials">
        {COLOURS.map((each, i) => (
          <div key={each} role="group" aria-label={`The ${each} dial`}>
            <Colour colour={i} />
            {ARROWS.map((arrow, side) => (
              <span key={arrow} data-side={arrow}>
                {table[i * ARROWS.length + side]}
              </span>
            ))}
          </div>
        ))}
      </div>
    ),
  },
  "piles arrows": {
    how: "Start at the ring. Each pile says how far, and its arrow which way. Go on from where you stop.",
    Aid: ({ table }) => (
      <Board
        {...{ table, width: WALK }}
        under={(x, y) =>
          x === (WALK - 1) / 2 &&
          y === (WALK - 1) / 2 && <i className="lock-start" />
        }
      />
    ),
  },
}

/** For so many steps the walker is told that the door has locked. */
const NEWS = 160
/** Which of it there is to tell now, if anything. */
export const newsOf = (lock: Lock | null, out: number): string | null => {
  if (!lock) return null
  if (lock.isOpen) return "The diner is open."
  return out < NEWS
    ? "The diner has locked behind you. Look for what your friend asks for."
    : null
}

export const Lockpad = ({
  lock,
  isResting,
  isTold = false,
  say,
}: Readonly<{
  lock: Lock
  /** It takes nothing right after a wrong code. */
  isResting: boolean
  /** Who walks is a helper, and can't say it. */
  isTold?: boolean
  say: (choice: string) => void
}>) => {
  const [typed, setTyped] = useState("")
  const isShut = isResting || lock.isOpen
  const type = (key: string) => {
    if (isShut) return
    if (key === "Backspace") return setTyped((was) => was.slice(0, -1))
    if (!/^[1-9]$/.test(key)) return
    const next = typed + key
    if (next.length === LONG) say(codeChoice(next))
    setTyped(next.length === LONG ? "" : next)
  }
  const latest = useRef(type)
  useEffect(() => {
    latest.current = type
  })
  useEffect(() => {
    const onKey = ({ key, repeat }: KeyboardEvent) => {
      if (!repeat) latest.current(key)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])
  if (lock.isOpen) return <p className="lock-pad is-open">THE DOOR IS OPEN</p>
  const { puzzle, boards } = lock
  const { how, Aid } = AIDS[pairOf(puzzle)]
  return (
    <section className="lock-pad" aria-label="The lock of the door">
      <h2>{isResting ? "WRONG CODE" : "HOME IS LOCKED"}</h2>
      {puzzle.kinds.map((kind, i) => (
        <p key={kind}>
          {CLUE_NAMES[kind]} at {NAMES[BLOCKS[boards[i].block].id]}
        </p>
      ))}
      {isTold && <Read lock={lock} />}
      <p className="lock-how">{how}</p>
      <Aid table={puzzle.table} />
      <output>{typed.padEnd(LONG, "_")}</output>
      <div className="lock-keys">
        {Array.from({ length: 9 }, (_, i) => `${i + 1}`).map((key) => (
          <button
            type="button"
            key={key}
            disabled={isResting}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => type(key)}
          >
            {key}
          </button>
        ))}
      </div>
    </section>
  )
}
