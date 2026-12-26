import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react"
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

type TakingsProps = Readonly<{
  label: string
  /** The sum, for which its letters are as large as there is room. */
  amount: string
  /** Another sum under it, for which it is smaller. A plain one has larger letters. */
  under?: Readonly<{ label: string; amount: ReactNode; isPlain?: boolean }>
  /** Only screen readers are told the label, and the sum has all of the room. */
  isPlain?: boolean
  /** What shows the sum, if it isn't only written. */
  children?: ReactNode
}>
/** The sum at the top of a sign, beside the coins. */
export const Takings = ({
  label,
  amount,
  under,
  isPlain = false,
  children = amount,
}: TakingsProps) => {
  const most = under ? (under.isPlain ? 84 : 112) : isPlain ? 176 : 136
  return (
    <div className="takings" data-is-plain={isPlain}>
      <dt className={isPlain ? "read-out" : undefined}>{label}</dt>
      <dd
        className="taken"
        style={{
          fontSize: units(sizeFor(amount, most, 400, 0.5)),
        }}
      >
        {children}
      </dd>
      {under && (
        <div className="in-all" data-is-plain={under.isPlain ?? false}>
          <dt className={under.isPlain ? "read-out" : undefined}>
            {under.label}
          </dt>
          <dd>{under.amount}</dd>
        </div>
      )}
    </div>
  )
}

type SignProps = Readonly<{
  heading: string
  /** How high all that is on its paper is. */
  paper: number
  /** What its button says. */
  close: string
  /** Whether it can be closed by now. */
  canClose: boolean
  controls: Controls
  /** Closes it with its button or Escape, if not as interact does. */
  onClose?: () => void
  /** Called as the button gets the focus. */
  onFocus?: () => void
  /** Whether interact presses the button, and nothing else on the sign. */
  isMarked?: boolean
  /** What is told on it, in a list of terms. */
  children: ReactNode
  /** What else there is to press, on it or beside it. */
  beside?: ReactNode
}>

/** A brass sign with a paper, and a button that closes it: for the end of a day. */
export const Sign = ({
  heading,
  paper: list,
  close,
  canClose,
  controls,
  onClose = controls.confirm,
  onFocus,
  isMarked = true,
  children,
  beside,
}: SignProps) => {
  const sign = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  // The one with the focus is always the marked one. At first it is given to it by
  // the screen, which has yet to see what had it before: see `useFocusBack`.
  const wasMarked = useRef(isMarked)
  useLayoutEffect(() => {
    if (isMarked && !wasMarked.current) button.current?.focus()
    wasMarked.current = isMarked
  }, [isMarked])
  const [title, about] = [useId(), useId()]
  // E and the gamepad go through the controls by themselves. Like them, nothing
  // here closes it before it can be: see `askedOf`.
  const { confirm, skip, watchPresses } = controls
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const { key, repeat, isComposing, target } = event
      if (repeat || isComposing) return
      if (key !== "Escape" && key !== "Enter") return
      const pressed =
        target instanceof Element && sign.current?.contains(target)
          ? target
          : null
      // Or a browser would then click the button with the focus, which can be another by
      // now. Not elsewhere, as a sign is also on the start screen: see ReportWarmUp.
      if (pressed) event.preventDefault()
      const isOnDisabled = pressed?.closest('[aria-disabled="true"]') != null
      if (!canClose) skip()
      else if (key === "Escape") onClose()
      else if (!isOnDisabled) confirm()
    }
    window.addEventListener("keydown", onKeyDown)
    const stop = watchPresses((action) => {
      if (action !== "back") return
      if (canClose) onClose()
      else skip()
    })
    return () => {
      window.removeEventListener("keydown", onKeyDown)
      stop()
    }
  }, [canClose, confirm, skip, watchPresses, onClose])

  const paper = list + 2 * SIGN.paperPadding
  const size = {
    ...{ "--wide": SIGN.width, "--high": signHeight(paper) },
    "--paper-high": paper,
  } as CSSProperties
  return (
    <div
      ref={sign}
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
      {beside}
      <button
        ref={button}
        type="button"
        className="close"
        data-focus
        // It keeps the focus meanwhile, as one that is disabled couldn't.
        aria-disabled={!canClose}
        onFocus={onFocus}
        onClick={canClose ? onClose : undefined}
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
