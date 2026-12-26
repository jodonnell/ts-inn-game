import { useLayoutEffect, useRef, useSyncExternalStore } from "react"
import type { Controls } from "@/src/session/controls"
import { SELL_JUNK } from "@/src/sim/shop"
import type { MortgageHud } from "./hud/evening"
import { Line, Sign, Takings, units } from "./Sign"
import type { Words } from "./words"

/** How high each line on the paper is. */
const HIGH = { sum: 82, note: 60 }

type SaleProps = Readonly<{
  sells: number
  isMarked: boolean
  canClose: boolean
  words: Words
  controls: Controls
}>
/** What wood and metal bring towards the bill, on a button that sells them. */
const Sale = ({ sells, isMarked, canClose, words, controls }: SaleProps) => {
  const button = useRef<HTMLButtonElement>(null)
  // The one with the focus is always the marked one.
  useLayoutEffect(() => {
    if (isMarked) button.current?.focus()
  }, [isMarked])
  const name = words.choice(SELL_JUNK, null)
  const label = words.gain(sells)
  return (
    <div className="sum item sale" style={{ height: units(HIGH.sum) }}>
      <dt>{name}</dt>
      <dd>
        <button
          ref={button}
          type="button"
          aria-label={`${name}, ${label}`}
          aria-disabled={!canClose}
          tabIndex={canClose ? 0 : -1}
          onFocus={() => controls.pointAt(SELL_JUNK)}
          onClick={canClose ? () => controls.choose(SELL_JUNK) : undefined}
        >
          {label}
        </button>
      </dd>
    </div>
  )
}

type MortgageProps = Readonly<{
  mortgage: MortgageHud
  words: Words
  controls: Controls
}>

/** What is due for the inn and its staff on an evening, on the same sign as the report. */
export const Mortgage = ({ mortgage, words, controls }: MortgageProps) => {
  const { money, valued, wages, lyle, hands, fine, before, due, pays } =
    mortgage
  const { left, tomorrow, forecast, sells, canClose } = mortgage
  const cursor = useSyncExternalStore(controls.watchCursor, controls.cursor)
  const letter = mortgage.letter && words.letter(mortgage.letter)
  const sums = [
    ["today", mortgage.mortgage],
    ...(valued > 0 ? [["valued", valued] as const] : []),
    ...(wages > 0 ? [["wages", wages] as const] : []),
    ...(lyle > 0 ? [["lyle", lyle] as const] : []),
    ...hands.map(({ id, pay }) => [id, pay] as const),
    ...(fine > 0 ? [["fine", fine] as const] : []),
    ...(before > 0 ? [["before", before] as const] : []),
  ] as const
  const note =
    left > 0
      ? words.mortgageLeft(left)
      : due === 0
        ? words.mortgage("paid")
        : null
  // What the shop can still be paid with
  const keeps = left > 0 && money > pays ? money - pays : null
  const notes = [note, keeps, tomorrow, forecast].filter(
    (each) => each !== null,
  )
  return (
    <Sign
      heading={words.mortgage("title")}
      paper={
        HIGH.sum * (sums.length + Number(sells !== null)) +
        HIGH.note * notes.length
      }
      // Not whatever is marked
      onClose={() => controls.choose("payMortgage")}
      onFocus={() => controls.pointAt("payMortgage")}
      isMarked={cursor !== SELL_JUNK}
      close={pays > 0 ? words.payMortgage(pays) : words.choice("goOn", null)}
      {...{ canClose, controls }}
    >
      <Takings
        label={words.mortgage("due")}
        amount={words.money(due)}
        under={{ label: words.mortgage("have"), amount: words.money(money) }}
      />
      <div className="paper">
        {sums.map(([id, amount]) => (
          <div key={id} className="sum" style={{ height: units(HIGH.sum) }}>
            <dt>{words.mortgage(id)}</dt>
            <dd>{words.cost(amount)}</dd>
          </div>
        ))}
        {sells !== null && (
          <Sale
            isMarked={cursor === SELL_JUNK}
            {...{ sells, canClose, words, controls }}
          />
        )}
        {note !== null && (
          <Line
            {...{ text: note, className: "left", size: 40, height: HIGH.note }}
          />
        )}
        {keeps !== null && (
          <Line
            text={words.bankLeaves(keeps)}
            {...{ className: "left", size: 40, height: HIGH.note }}
          />
        )}
        <Line
          text={words.mortgageTomorrow(tomorrow)}
          {...{ className: "tomorrow", size: 40, height: HIGH.note }}
        />
        {forecast && (
          <Line
            text={words.forecast(forecast)}
            {...{ className: "forecast", size: 40, height: HIGH.note }}
          />
        )}
      </div>
      {letter && (
        <div className="bank-letter">
          <dt>{words.bankWrites()}</dt>
          <dd>{letter.text}</dd>
          <dd className="signed">{letter.signed}</dd>
        </div>
      )}
    </Sign>
  )
}
