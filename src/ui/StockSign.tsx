import type { ReactNode } from "react"
import type { Stock } from "@/src/sim/junk"
import { Gold, sizeFor } from "./brass"
import { useCounting } from "./counting"

/*
 * The wood and metal that the junk in the cellar has given: a picture of each, and the
 * small sign with both that hangs under the plaque. See Plaque.tsx.
 */

const Board = ({
  x,
  y,
  length = 96,
}: Readonly<{ x: number; y: number; length?: number }>) => (
  <g stroke="#4a2a0c" strokeWidth="4" strokeLinejoin="round">
    <path d={`M${x} ${y}l16 -13h${length}l-16 13z`} fill="#e8bd80" />
    <path d={`M${x} ${y}h${length}v19h${-length}z`} fill="#c58a45" />
    <path d={`M${x + length} ${y}l16 -13v19l-16 13z`} fill="#8f5a26" />
    <path
      d={`M${x + 12} ${y + 7}h34M${x + 56} ${y + 12}h28`}
      stroke="#8f5a26"
      strokeWidth="3"
      strokeLinecap="round"
    />
  </g>
)

/** Three planks, one thrown onto the others. */
const Planks = () => (
  <>
    <Board x={6} y={86} />
    <Board x={14} y={62} length={92} />
    <g transform="rotate(-7 52 38)">
      <Board x={4} y={38} />
    </g>
  </>
)

/** The bend of a steel pipe, with a collar at each end. */
const Pipe = () => {
  const bend = "M20 82H58Q82 82 82 58V22"
  return (
    <g fill="none" strokeLinejoin="round">
      <path d={bend} stroke="#23282b" strokeWidth="42" />
      <path d={bend} stroke="#98a5aa" strokeWidth="34" />
      <path d="M20 91H61Q91 91 91 61V22" stroke="#66737a" strokeWidth="15" />
      <path d="M20 73H55Q73 73 73 55V22" stroke="#e9f0f0" strokeWidth="6" />
      <g fill="#b4bfc3" stroke="#23282b" strokeWidth="4">
        <rect x="6" y="54" width="18" height="56" rx="4" />
        <rect x="54" y="6" width="56" height="18" rx="4" />
      </g>
      <path
        d="M12 62v14M62 12h14"
        stroke="#f6fafa"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </g>
  )
}

/** Where the bell of the plaque goes down into the sign, its edge goes around it. */
const SIGN =
  "M238 890H545Q572 890 585 907Q615 960 665 960T745 907Q758 890 785 890H1092Q1096 916 1124 922V1024Q1096 1030 1092 1056H238Q234 1030 206 1024V922Q234 916 238 890Z"

/** Two links seen from their front, and one from its side that joins them. */
const Chain = ({ x }: Readonly<{ x: number }>) => (
  <>
    {[818, 878].map((y) => (
      <Gold
        key={y}
        d={`M${x - 11} ${y - 6}a11 11 0 0 1 22 0v12a11 11 0 0 1 -22 0Z`}
        width={7}
      />
    ))}
    <Gold d={`M${x} 834q1 14 0 28`} width={9} />
  </>
)

/** One of them on the sign, with its picture from there on. */
const Kind = ({
  x,
  amount,
  children,
}: Readonly<{ x: number; amount: number; children: ReactNode }>) => {
  const { shown, changes } = useCounting(amount)
  return (
    <>
      <g transform={`translate(${x} 910) scale(1.1)`}>
        {/* Another one for each change, for it to jump anew */}
        <g key={changes} className={changes > 0 ? "picture jumps" : "picture"}>
          {children}
        </g>
      </g>
      <text
        className="money"
        x={x + 240}
        y="1014"
        fontSize={sizeFor(String(shown), 120, 190, 0.5)}
      >
        {shown}
      </text>
    </>
  )
}

/** How far down the plaque goes with it, in its units. */
export const STOCK_SIGN_END = 1077

export const StockSign = ({
  stock: { wood, metal },
}: Readonly<{ stock: Stock }>) => (
  <g className="stock">
    <Chain x={285} />
    <Chain x={1045} />
    <path d={SIGN} fill="url(#brass-green)" />
    <Gold d={SIGN} width={14} />
    <Kind x={246} amount={wood}>
      <Planks />
    </Kind>
    <Kind x={756} amount={metal}>
      <Pipe />
    </Kind>
  </g>
)

const PICTURES = { wood: Planks, metal: Pipe }

/** One of them in a line of text: its picture, as high as the letters, and how much. */
const InLine = ({
  kind,
  amount,
}: Readonly<{ kind: keyof Stock; amount: number }>) => {
  const { shown, changes } = useCounting(amount)
  const Picture = PICTURES[kind]
  return (
    <span>
      <svg
        key={changes}
        className={changes > 0 ? "picture jumps" : "picture"}
        viewBox="0 6 118 106"
      >
        <Picture />
      </svg>
      {shown}
    </span>
  )
}

/**
 * So much wood and metal in a line of text, with a picture of each. Screen readers are told
 * `told`. What there is none of is left out if it `isPrice`.
 */
export const StockLine = ({
  stock,
  told,
  isPrice = false,
}: Readonly<{ stock: Stock; told: string; isPrice?: boolean }>) => (
  <>
    <span className="read-out">{told}</span>
    <span className="stock-line" aria-hidden="true">
      {(["wood", "metal"] as const)
        .filter((kind) => !isPrice || stock[kind] > 0)
        .map((kind) => (
          <InLine key={kind} kind={kind} amount={stock[kind]} />
        ))}
    </span>
  </>
)
