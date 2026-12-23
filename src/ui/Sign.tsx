import { useEffect, useId, type CSSProperties, type ReactNode } from "react"
import type { Controls } from "@/src/session/controls"
import { Gold, sizeFor } from "./brass"
import { BUTTON, ReportSign, SIGN, signHeight } from "./ReportSign"

/*
 * Everything is measured in the units of the sign, which is as large as the window
 * lets it be: `--u` in ui.css is one of them.
 */
export const units = (count: number) => `calc(var(--u) * ${count})`

/** How much room there is for a line on the paper. */
const LINE_WIDTH = 880

type LineProps = Readonly<{
  text: string
  className: string
  /** How large its letters are at most. */
  size: number
  height: number
  isShown?: boolean
}>
/** One line on the paper, with letters small enough for it to be only one. */
export const Line = ({
  text,
  className,
  size,
  height,
  isShown = true,
}: LineProps) => (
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

type SignProps = Readonly<{
  heading: string
  /** How high all that is on its paper is. */
  paper: number
  /** What its button says. */
  close: string
  /** Whether it can be closed by now. */
  canClose: boolean
  controls: Controls
  /** What is told on it, in a list of terms. */
  children: ReactNode
}>

/** A brass sign with a paper, and a button that closes it: for the end of a day. */
export const Sign = ({
  heading,
  paper: list,
  close,
  canClose,
  controls,
  children,
}: SignProps) => {
  const [title, about] = [useId(), useId()]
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

  const paper = list + 2 * SIGN.paperPadding
  const size = {
    ...{ "--wide": SIGN.width, "--high": signHeight(paper) },
    "--paper-high": paper,
  } as CSSProperties
  return (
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
      <dl id={about}>{children}</dl>
      <button
        type="button"
        className="close"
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
  )
}
