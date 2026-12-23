import {
  Fragment,
  useEffect,
  useId,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react"
import type { Controls } from "@/src/session/controls"
import { CONFIG } from "@/src/sim/config"
import { Gold, sizeFor } from "./brass"
import type { ReportHud } from "./hud"
import { ONE_PRESS, useFocusBack, useScreenFocus } from "./menuKeys"
import { BUTTON, ReportSign, SIGN, signHeight } from "./ReportSign"
import type { Words } from "./words"

/*
 * Everything is measured in the units of the sign, which is as large as the window
 * lets it be: `--u` in ui.css is one of them.
 */
const units = (count: number) => `calc(var(--u) * ${count})`

/** How high each line on the paper is. */
const HIGH = { heading: 92, guest: 82, reason: 40, left: 44 }
/** A longer list than this scrolls, for the sign not to get too small to read. */
const LONGEST_LIST = 1000
/** How much room there is for a line of it. */
const LINE_WIDTH = 880

/** Drawn, as a font may have none. Screen readers are told how many it will be. */
const Stars = ({
  stars,
  shown,
  words,
}: Readonly<{ stars: number; shown: number; words: Words }>) => (
  <span className="stars" role="img" aria-label={words.stars(stars)}>
    {Array.from({ length: CONFIG.stars.most }, (_, index) => (
      <i key={index} data-is-given={index < shown} />
    ))}
  </span>
)

type LineProps = Readonly<{
  text: string
  className: string
  /** How large its letters are at most. */
  size: number
  height: number
  isShown: boolean
}>
/** One line on the paper, with letters small enough for it to be only one. */
const Line = ({ text, className, size, height, isShown }: LineProps) => (
  <dd
    className={className}
    data-is-shown={isShown}
    style={{
      height: units(height),
      fontSize: units(sizeFor(text, size, LINE_WIDTH, 0.46)),
    }}
  >
    {text}
  </dd>
)

const Heading = ({
  children,
  isShown = true,
}: Readonly<{ children: ReactNode; isShown?: boolean }>) => (
  <dt
    className="heading"
    data-is-shown={isShown}
    style={{ height: units(HIGH.heading) }}
  >
    <span>{children}</span>
  </dt>
)

type ReportProps = Readonly<{
  report: ReportHud
  words: Words
  controls: Controls
}>

/** What guests paid, which counts up on screen. */
const Takings = ({
  report: { taken, takenInAll, revealed },
  words,
}: Omit<ReportProps, "controls">) => {
  const isMore = takenInAll > taken
  const all = words.money(taken)
  return (
    <div className="takings" data-has-more={isMore}>
      <dt>{words.report("taken")}</dt>
      <dd
        className="taken"
        style={{ fontSize: units(sizeFor(all, isMore ? 112 : 136, 400, 0.5)) }}
      >
        <span className="read-out">{all}</span>
        <span className="counted" aria-hidden="true">
          {words.money(revealed.taken)}
        </span>
      </dd>
      {isMore && (
        <div className="in-all" data-is-shown={revealed.isAllShown}>
          <dt>{words.report("takenInAll")}</dt>
          <dd>{words.money(takenInAll)}</dd>
        </div>
      )}
    </div>
  )
}

/** Who checked out, and what is left undone. */
const Paper = ({ report, words }: Omit<ReportProps, "controls">) => {
  const { checkedOut, undone, binsLeft, revealed } = report
  const left = [...undone.map(words.notMadeUp), ...binsLeft.map(words.binLeft)]
  return (
    <div className="paper">
      <Heading>{words.report("checkedOut")}</Heading>
      {checkedOut.length === 0 && (
        <Line
          {...{ text: words.report("nobody"), className: "nobody" }}
          {...{ size: 44, height: HIGH.guest, isShown: true }}
        />
      )}
      {checkedOut.map(({ room, amount, stars, reasons }, index) => {
        const shown = revealed.stars[index]
        return (
          <Fragment key={index}>
            <dd
              className="paid"
              data-is-shown={shown !== null}
              style={{ height: units(HIGH.guest) }}
            >
              <span>{words.roomNumber(room)}</span>{" "}
              <span>{words.money(amount)}</span>
              <Stars stars={stars} shown={shown ?? 0} words={words} />
            </dd>
            {reasons.map((reason) => (
              <Line
                key={reason}
                {...{ text: words.reason(reason), className: "reason" }}
                {...{ size: 31, height: HIGH.reason, isShown: shown === stars }}
              />
            ))}
          </Fragment>
        )
      })}
      {left.length > 0 && (
        <Heading isShown={revealed.isAllShown}>
          {words.report("undone")}
        </Heading>
      )}
      {left.map((text) => (
        <Line
          key={text}
          {...{ text, className: "undone", size: 34, height: HIGH.left }}
          isShown={revealed.isAllShown}
        />
      ))}
    </div>
  )
}

/** How high all that is on the paper is. */
const listHeight = ({ checkedOut, undone, binsLeft }: ReportHud) => {
  const left = undone.length + binsLeft.length
  const reasons = checkedOut.flatMap(({ reasons }) => reasons).length
  return (
    HIGH.heading +
    HIGH.guest * Math.max(1, checkedOut.length) +
    HIGH.reason * reasons +
    (left > 0 ? HIGH.heading + HIGH.left * left : 0)
  )
}

/**
 * How the day went, for who goes to bed, on a brass sign. It is revealed bit by bit:
 * see ceremony.ts.
 */
export const Report = ({ report, words, controls }: ReportProps) => {
  const [title, about] = [useId(), useId()]
  const screen = useRef<HTMLDivElement>(null)
  const { canClose } = report.revealed
  useFocusBack()
  useScreenFocus(screen, "report")
  // E and the gamepad go through the controls by themselves. Like them, nothing
  // here closes it before it can be: see `askedOf`.
  const { confirm, skip } = controls
  useEffect(() => {
    const onKeyDown = ({ key, repeat, isComposing }: KeyboardEvent) => {
      if (repeat || isComposing) return
      if (key !== "Escape" && key !== "Enter") return
      if (canClose) confirm()
      else skip()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [canClose, confirm, skip])

  const paper =
    Math.min(LONGEST_LIST, listHeight(report)) + 2 * SIGN.paperPadding
  const heading = words.report("title")
  const close = words.choice("goodNight", null)
  const size = {
    ...{ "--wide": SIGN.width, "--high": signHeight(paper) },
    "--paper-high": paper,
  } as CSSProperties
  return (
    <div ref={screen} className="report" {...ONE_PRESS}>
      <div
        className="brass-sign"
        role="dialog"
        aria-modal="true"
        aria-labelledby={title}
        aria-describedby={about}
        style={size}
        onClick={canClose ? undefined : skip}
      >
        <ReportSign paper={paper} />
        <h2
          id={title}
          style={{ fontSize: units(sizeFor(heading, 112, 660, 0.46)) }}
        >
          {heading}
        </h2>
        <dl id={about}>
          <Takings report={report} words={words} />
          <Paper report={report} words={words} />
        </dl>
        <button
          type="button"
          data-focus
          // It keeps the focus meanwhile, as one that is disabled couldn't.
          aria-disabled={!canClose}
          onClick={canClose ? confirm : undefined}
        >
          <svg viewBox="0 0 680 164" aria-hidden="true">
            <path d={BUTTON} fill="url(#brass-red)" />
            <Gold d={BUTTON} width={16} />
          </svg>
          <span style={{ fontSize: units(sizeFor(close, 88, 500, 0.46)) }}>
            {close}
          </span>
        </button>
      </div>
    </div>
  )
}
