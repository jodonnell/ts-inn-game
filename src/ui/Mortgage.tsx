import type { Controls } from "@/src/session/controls"
import type { MortgageHud } from "./hud/evening"
import { Line, Sign, Takings, units } from "./Sign"
import type { Words } from "./words"

/** How high each line on the paper is. */
const HIGH = { sum: 82, note: 60 }

type MortgageProps = Readonly<{
  mortgage: MortgageHud
  words: Words
  controls: Controls
}>

/** What is due for the inn and its staff on an evening, on the same sign as the report. */
export const Mortgage = ({ mortgage, words, controls }: MortgageProps) => {
  const { money, valued, wages, lyle, hands, fine, before, due, pays } =
    mortgage
  const { left, tomorrow, forecast, canClose } = mortgage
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
      paper={HIGH.sum * sums.length + HIGH.note * notes.length}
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
