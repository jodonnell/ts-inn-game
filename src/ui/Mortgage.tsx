import type { Controls } from "@/src/session/controls"
import { sizeFor } from "./brass"
import type { MortgageHud } from "./hud/evening"
import { Line, Sign, units } from "./Sign"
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
  const { money, wages, before, due, pays, left, canClose } = mortgage
  const sums = [
    ["today", mortgage.mortgage],
    ...(wages > 0 ? [["wages", wages] as const] : []),
    ...(before > 0 ? [["before", before] as const] : []),
  ] as const
  const all = words.money(due)
  return (
    <Sign
      heading={words.mortgage("title")}
      paper={HIGH.sum * sums.length + HIGH.note}
      close={pays > 0 ? words.payMortgage(pays) : words.choice("goOn", null)}
      {...{ canClose, controls }}
    >
      <div className="takings" data-has-more="true">
        <dt>{words.mortgage("due")}</dt>
        <dd
          className="taken"
          style={{ fontSize: units(sizeFor(all, 112, 400, 0.5)) }}
        >
          {all}
        </dd>
        <div className="in-all">
          <dt>{words.mortgage("have")}</dt>
          <dd>{words.money(money)}</dd>
        </div>
      </div>
      <div className="paper">
        {sums.map(([id, amount]) => (
          <div key={id} className="sum" style={{ height: units(HIGH.sum) }}>
            <dt>{words.mortgage(id)}</dt>
            <dd>{words.cost(amount)}</dd>
          </div>
        ))}
        {(left > 0 || due === 0) && (
          <Line
            text={left > 0 ? words.mortgageLeft(left) : words.mortgage("paid")}
            {...{ className: "left", size: 40, height: HIGH.note }}
          />
        )}
      </div>
    </Sign>
  )
}
