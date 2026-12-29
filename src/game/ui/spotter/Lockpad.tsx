import { useEffect, useRef, useState, type ReactNode } from "react"
import {
  codeChoice,
  COLOURS,
  digitOf,
  SIGNS,
  type Lock,
} from "@/src/game/sim/spotter/lock"
import { NAMES } from "@/src/game/sim/spotter/places"
import { BLOCKS } from "@/src/outside/town/sim/map/twisted"

/*
 * The lock of the diner's door: the pilot has a table and a keypad, and who walks has what they have
 * read out there. Neither is shown what the other has.
 */

const LONG = 4

/** Painted in a hurry, each in a box of 24 by 24. */
const SHAPES: Readonly<Record<(typeof SIGNS)[number], ReactNode>> = {
  eye: (
    <>
      <path d="M2 12 Q12 2 22 12 Q12 22 2 12Z" />
      <circle cx="12" cy="12" r="2.5" />
    </>
  ),
  moon: <path d="M16 3 A10 10 0 1 0 20 18 A9 9 0 0 1 16 3Z" />,
  hook: <path d="M14 2 V14 A5 5 0 1 1 4 14 L7 11" />,
  waves: (
    <path d="M3 6 Q8 0 12 6 T21 6 M3 12 Q8 6 12 12 T21 12 M3 18 Q8 12 12 18 T21 18" />
  ),
  fork: <path d="M12 22 V11 M5 3 V8 Q5 12 12 12 Q19 12 19 8 V3 M12 3 V12" />,
  star: <path d="M12 2 V22 M3 7 L21 17 M21 7 L3 17" />,
}
const Sign = ({ sign }: Readonly<{ sign: number }>) => (
  <svg
    className="lock-sign"
    viewBox="0 0 24 24"
    role="img"
    aria-label={SIGNS[sign]}
  >
    {SHAPES[SIGNS[sign]]}
  </svg>
)
const Colour = ({ colour }: Readonly<{ colour: number }>) => (
  <i
    className={`lock-colour ${COLOURS[colour]}`}
    role="img"
    aria-label={COLOURS[colour]}
  />
)

/** What of that has been read. */
const Read = ({ lock }: Readonly<{ lock: Lock }>) => (
  <>
    {lock.boards[0].isRead && (
      <ul className="lock-row" aria-label="The painted signs">
        {lock.signs.map((sign) => (
          <li key={sign}>
            <Sign sign={sign} />
          </li>
        ))}
      </ul>
    )}
    {lock.boards[1].isRead && (
      <ul className="lock-row" aria-label="The painted colours">
        {lock.colours.map((colour, i) => (
          <li key={i}>
            <Colour colour={colour} />
          </li>
        ))}
      </ul>
    )}
  </>
)

/** What the walker has found out, to be told to the pilot. */
export const Painted = ({ lock }: Readonly<{ lock: Lock }>) => {
  const left = lock.boards.filter(({ isRead }) => !isRead).length
  return (
    <div className="lock-painted" role="status">
      <p>
        {lock.isOpen
          ? "The diner is open."
          : left === 2
            ? "The diner has locked behind you. The code is painted in two places."
            : left === 1
              ? "Tell your friend. There is another one."
              : "Tell your friend, for the code."}
      </p>
      {!lock.isOpen && <Read lock={lock} />}
    </div>
  )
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
  const [one, other] = lock.boards.map(({ block }) => NAMES[BLOCKS[block].id])
  return (
    <section className="lock-pad" aria-label="The lock of the door">
      <h2>{isResting ? "WRONG CODE" : "HOME IS LOCKED"}</h2>
      <p>
        Signs painted at {one}, colours at {other}
      </p>
      {isTold && <Read lock={lock} />}
      <table>
        <thead>
          <tr>
            <th aria-hidden="true" />
            {COLOURS.map((each, i) => (
              <th key={each} scope="col">
                <Colour colour={i} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {SIGNS.map((each, sign) => (
            <tr key={each}>
              <th scope="row">
                <Sign sign={sign} />
              </th>
              {COLOURS.map((colour, i) => (
                <td key={colour}>{digitOf(lock, sign, i)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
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
