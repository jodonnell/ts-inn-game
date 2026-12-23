import { Fragment, useEffect, useId, useRef, type ReactNode } from "react"
import type { Controls } from "@/src/session/controls"
import { CONFIG } from "@/src/sim/config"
import type { ReportHud } from "./hud"
import { ONE_PRESS, useFocusBack, useScreenFocus } from "./menuKeys"
import type { Words } from "./words"

/** Drawn, as a font may have none. Screen readers are told how many. */
const Stars = ({ stars, words }: Readonly<{ stars: number; words: Words }>) => (
  <span className="stars" role="img" aria-label={words.stars(stars)}>
    {Array.from({ length: CONFIG.stars.most }, (_, index) => (
      <i key={index} data-is-given={index < stars} />
    ))}
  </span>
)

type NoteProps = Readonly<{
  title: string
  /** What the button says that closes it. */
  close: string
  controls: Controls
  children: ReactNode
}>

/** A report in a window over the game: headings, and what there is to say of each. */
const ReportNote = ({
  title: says,
  close,
  controls: { confirm },
  children,
}: NoteProps) => {
  const [title, about] = [useId(), useId()]
  const screen = useRef<HTMLDivElement>(null)
  useFocusBack()
  useScreenFocus(screen, "report")
  // E and the gamepad go through the controls by themselves. Like them, nothing
  // here closes it before it can be: see `askedOf`.
  useEffect(() => {
    const onKeyDown = ({ key, repeat, isComposing }: KeyboardEvent) => {
      if (repeat || isComposing) return
      if (key === "Escape" || key === "Enter") confirm()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [confirm])
  return (
    <div ref={screen} className="report" {...ONE_PRESS}>
      <div
        className="note"
        role="dialog"
        aria-modal="true"
        aria-labelledby={title}
        aria-describedby={about}
      >
        <h2 id={title}>{says}</h2>
        <dl id={about}>{children}</dl>
        <button type="button" data-focus onClick={confirm}>
          {close}
        </button>
      </div>
    </div>
  )
}

/** The rooms that aren't made up, and the bins that aren't empty, if any. */
const LeftUndone = ({
  report: { undone, binsLeft },
  words,
}: Readonly<{
  report: Pick<ReportHud, "undone" | "binsLeft">
  words: Words
}>) => (
  <>
    {undone.length + binsLeft.length > 0 && <dt>{words.report("undone")}</dt>}
    {undone.map((each) => (
      <dd key={each.room}>{words.notMadeUp(each)}</dd>
    ))}
    {binsLeft.map((each) => (
      <dd key={each.room}>{words.binLeft(each)}</dd>
    ))}
  </>
)

type ReportProps = Readonly<{
  report: ReportHud
  words: Words
  controls: Controls
}>

/** How the day went, for who goes to bed. */
export const Report = ({ report, words, controls }: ReportProps) => {
  const { taken, takenInAll, checkedOut } = report
  return (
    <ReportNote
      title={words.report("title")}
      close={words.choice("goodNight", null)}
      controls={controls}
    >
      <dt>{words.report("taken")}</dt>
      <dd className="taken">{taken}</dd>
      {takenInAll > taken && (
        <>
          <dt>{words.report("takenInAll")}</dt>
          <dd>{takenInAll}</dd>
        </>
      )}
      <dt>{words.report("checkedOut")}</dt>
      {checkedOut.length === 0 && <dd>{words.report("nobody")}</dd>}
      {checkedOut.map((each, index) => (
        <Fragment key={index}>
          <dd className="paid">
            <span>{words.paid(each)}</span>
            <Stars stars={each.stars} words={words} />
          </dd>
          {each.reasons.map((reason) => (
            <dd key={reason} className="reason">
              {words.reason(reason)}
            </dd>
          ))}
        </Fragment>
      ))}
      <LeftUndone report={report} words={words} />
    </ReportNote>
  )
}
