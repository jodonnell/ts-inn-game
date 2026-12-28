import { Fragment, type ReactNode } from "react"
import type { Controls } from "@/src/session/controls"
import { CONFIG } from "@/src/sim/config"
import type { ReportHud } from "./hud/evening"
import { Line, Sign, Takings, units } from "./Sign"
import type { Words } from "./words"

/** How high each line on the paper is. */
const HIGH = {
  heading: 92,
  guest: 82,
  reason: 40,
  left: 44,
  truck: 80,
  sum: 60,
}
/** A longer list than this scrolls, for the sign not to get too small to read. */
const LONGEST_LIST = 1000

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

/** What guests paid, which counts up on screen, with no word of what it is. */
const Paid = ({
  report: { taken, revealed },
  words,
}: Omit<ReportProps, "controls">) => {
  const all = words.money(taken)
  return (
    <Takings label={words.report("taken")} amount={all} isPlain>
      <span className="read-out">{all}</span>
      <span className="counted" aria-hidden="true">
        {words.money(revealed.taken)}
      </span>
    </Takings>
  )
}

/** Who checks out on the next day, one line for each, and what all of them bring. */
const leavingLines = ({ leaving }: ReportHud, words: Words) => {
  if (leaving.length === 0) return [words.report("nobodyLeaves")]
  const all = leaving.reduce((sum, { about }) => sum + about, 0)
  return [
    ...leaving.map(words.leaves),
    ...(leaving.length > 1 ? [words.leavingBrings(all)] : []),
  ]
}

/** What each of the staff costs, and what is left from before. */
const staffSums = ({ staff: { paid, before } }: ReportHud, words: Words) => [
  ...paid.map(({ id, pay }) => [words.staff(id), pay] as const),
  ...(before > 0 ? [[words.staff("before"), before] as const] : []),
]

/** Who checked out, what the staff costs, what is left undone, and what the next day brings. */
const Paper = ({ report, words }: Omit<ReportProps, "controls">) => {
  const { checkedOut, tips, undone, binsLeft, truckAt, revealed } = report
  const { staff, forecast } = report
  const next = [
    ...leavingLines(report, words).map((text) => [text, "leaving"] as const),
  ]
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
      {checkedOut.map((each, index) => {
        const { room, amount, fullPrice, stars, reasons } = each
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
            {amount !== fullPrice && (
              <Line
                {...{ text: words.paidChange(amount - fullPrice) }}
                {...{ className: "change", size: 31, height: HIGH.reason }}
                isShown={shown === stars}
              />
            )}
          </Fragment>
        )
      })}
      {tips !== undefined && (
        <Line
          {...{ text: words.tips(tips), className: "change" }}
          {...{ size: 34, height: HIGH.left, isShown: revealed.isAllShown }}
        />
      )}
      {staffSums(report, words).map(([label, amount]) => (
        <div
          key={label}
          className="sum"
          data-is-shown={revealed.isAllShown}
          style={{ height: units(HIGH.sum) }}
        >
          <dt>{label}</dt>
          <dd>{words.cost(amount)}</dd>
        </div>
      ))}
      {staff.left > 0 && (
        <Line
          {...{ text: words.wagesLeft(staff.left), className: "left" }}
          {...{ size: 34, height: HIGH.left, isShown: revealed.isAllShown }}
        />
      )}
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
      {truckAt && (
        <Line
          {...{ text: words.truckComes(truckAt), className: "truck" }}
          {...{ size: 34, height: HIGH.truck, isShown: revealed.isAllShown }}
        />
      )}
      <Heading isShown={revealed.isAllShown}>
        {words.report("tomorrow")}
      </Heading>
      {next.map(([text, className]) => (
        <Line
          key={text}
          {...{ text, className, size: 34, height: HIGH.left }}
          isShown={revealed.isAllShown}
        />
      ))}
      {forecast && (
        <Line
          {...{ text: words.forecast(forecast), className: "forecast" }}
          {...{ size: 34, height: HIGH.left, isShown: revealed.isAllShown }}
        />
      )}
    </div>
  )
}

/** How high all that is on the paper is. */
const listHeight = ({
  checkedOut,
  tips,
  undone,
  binsLeft,
  leaving,
  truckAt,
  staff,
  forecast,
}: ReportHud) => {
  const left = undone.length + binsLeft.length
  const reasons = checkedOut.flatMap(({ reasons }) => reasons).length
  const changes = checkedOut.filter(
    ({ amount, fullPrice }) => amount !== fullPrice,
  ).length
  return (
    HIGH.heading +
    HIGH.guest * Math.max(1, checkedOut.length) +
    HIGH.reason * (reasons + changes) +
    (tips === undefined ? 0 : HIGH.left) +
    (left > 0 ? HIGH.heading + HIGH.left * left : 0) +
    HIGH.sum * (staff.paid.length + (staff.before > 0 ? 1 : 0)) +
    (staff.left > 0 ? HIGH.left : 0) +
    (truckAt ? HIGH.truck : 0) +
    (forecast ? HIGH.left : 0) +
    HIGH.heading +
    HIGH.left * (leaving.length > 1 ? leaving.length + 1 : 1)
  )
}

/**
 * How the day went, for who goes to bed, on a brass sign. It is revealed bit by bit:
 * see ceremony.ts.
 */
export const Report = ({ report, words, controls }: ReportProps) => (
  <Sign
    heading={words.report("title")}
    paper={Math.min(LONGEST_LIST, listHeight(report))}
    close={words.choice("goOn", null)}
    canClose={report.revealed.canClose}
    controls={controls}
  >
    <Paid report={report} words={words} />
    <Paper report={report} words={words} />
  </Sign>
)
