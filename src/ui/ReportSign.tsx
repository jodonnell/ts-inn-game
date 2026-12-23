import { memo } from "react"
import { Coins, Gold, Metals, MIRRORED_ABOUT } from "./brass"

/*
 * The brass sign that the report is on, as SVG. It grows with what is to be told: all
 * of it below the paper goes down by as much. Report.tsx puts the words on it, in the
 * same units.
 */

/** Where things are on it. */
export const SIGN = {
  ...{ left: 90, top: -8, width: 1270 },
  /** The paper: from where on, and how much is around what is written on it */
  ...{ paperTop: 478, paperPadding: 34 },
  /** From the end of the paper to that of the sign */
  belowPaper: 272,
}
/** How high it is, with a paper of this height. */
export const signHeight = (paper: number) =>
  SIGN.paperTop + paper + SIGN.belowPaper - SIGN.top

const MIDDLE = 725
const mirrored = MIRRORED_ABOUT(MIDDLE)

const HEADER =
  "M258 246Q252 205 222 196Q248 176 236 156Q400 92 500 84C560 70 590 34 725 34S890 70 950 84Q1050 92 1214 156Q1202 176 1228 196Q1198 205 1192 246Q960 214 725 214T258 246Z"
const TAKINGS =
  "M420 250H1030Q1036 292 1092 316V412Q1036 434 1030 468H420Q414 434 358 412V316Q414 292 420 250Z"
export const BUTTON =
  "M78 10H602Q612 36 650 44Q672 82 650 120Q612 128 602 154H78Q68 128 30 120Q8 82 30 44Q68 36 78 10Z"
const LEAVES = [
  "M640 82C612 84 596 74 572 76C592 60 622 62 640 82Z",
  "M644 72C626 66 616 52 598 50C620 42 642 52 644 72Z",
  "M642 92C622 98 610 94 594 100C606 84 628 80 642 92Z",
]
const BRACKET = "M240 160C222 214 158 196 146 262C142 292 160 300 164 284"
const SCROLL = [
  "M0 0C-40 -50 -92 -30 -172 -84C-112 -92 -44 -84 0 0Z",
  "M-34 -30C-70 -64 -70 -84 -104 -112C-50 -106 -30 -76 -34 -30Z",
  "M-46 -14C-84 -26 -100 -14 -134 -30C-110 0 -78 4 -46 -14Z",
]

/** A knob on top of a post, turned from brass. */
const Finial = () => (
  <g fill="url(#brass-round)" stroke="#2f1a08" strokeWidth="4">
    <path d="M96 184H214V204H96Z" />
    <path d="M118 184Q122 160 138 156H162Q178 160 182 184Z" />
    <path d="M136 156Q144 146 138 136H162Q156 146 164 156Z" />
    <path d="M118 108Q118 138 150 138T182 108Q182 88 150 88T118 108Z" />
    <circle cx="150" cy="80" r="10" />
  </g>
)

const Rivet = ({ x, y }: Readonly<{ x: number; y: number }>) => (
  <g>
    <circle
      {...{ cx: x, cy: y, r: 11 }}
      fill="url(#brass-coin)"
      stroke="#3b220b"
      strokeWidth="4"
    />
    <circle cx={x - 3} cy={y - 4} r="3.5" fill="#fff0c2" />
  </g>
)

/** Everything on the sign that is on both of its sides. */
const BothSides = ({ bottom, end }: { bottom: number; end: number }) => (
  <>
    <Finial />
    <Gold d={BRACKET} width={12} />
    <g fill="url(#brass-gold)" stroke="#3b220b" strokeWidth="3">
      {LEAVES.map((d) => (
        <path key={d} d={d} />
      ))}
      <g transform={`translate(384 ${end - 46}) scale(0.92)`}>
        {SCROLL.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </g>
    <Rivet x={280} y={202} />
    <Rivet x={392} y={364} />
    <Rivet x={243} y={SIGN.paperTop + 50} />
    <Rivet x={243} y={bottom - 50} />
  </>
)

/** The sign with a paper of this height, and nothing written on it. */
export const ReportSign = memo(({ paper }: Readonly<{ paper: number }>) => {
  const { left, top, width, paperTop } = SIGN
  const bottom = paperTop + paper
  const end = bottom + 232
  const body = `M122 200V${end - 96}Q168 ${end - 84} 176 ${end - 16}L610 ${end}Q725 ${end + 22} 840 ${end}L1274 ${end - 16}Q1282 ${end - 84} 1328 ${end - 96}V200Z`
  const foot = `M122 ${end - 250}Q138 ${end - 196} 224 ${end - 190}Q350 ${end - 184} 420 ${end - 110}H1030Q1100 ${end - 184} 1226 ${end - 190}Q1312 ${end - 196} 1328 ${end - 250}V${end - 96}Q1282 ${end - 84} 1274 ${end - 16}L840 ${end}Q725 ${end + 22} 610 ${end}L176 ${end - 16}Q168 ${end - 84} 122 ${end - 96}Z`
  const sheet = `M236 ${paperTop}H1214Q1216 ${paperTop + 30} 1256 ${paperTop + 38}V${bottom - 38}Q1216 ${bottom - 30} 1214 ${bottom}H236Q234 ${bottom - 30} 194 ${bottom - 38}V${paperTop + 38}Q234 ${paperTop + 30} 236 ${paperTop}Z`
  return (
    <svg
      className="sign"
      viewBox={`${left} ${top} ${width} ${signHeight(paper)}`}
      aria-hidden="true"
    >
      <Metals />
      <defs>
        <filter id="sign-shade" x="-10%" y="-10%" width="120%" height="130%">
          <feDropShadow dy="9" stdDeviation="9" floodOpacity="0.6" />
        </filter>
        {/* The grain of leather */}
        <filter id="sign-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence baseFrequency="0.55" numOctaves="2" seed="3" />
          <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.9 0 0 0 -0.25" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
      </defs>
      <path d={body} fill="url(#brass-red)" />
      <path d={foot} fill="url(#brass-green)" />
      <path d={body} filter="url(#sign-grain)" opacity="0.45" />
      <Gold d={foot} width={5} />
      <Gold d={body} width={30} />
      <g fill="url(#brass-gold)" stroke="#3b220b" strokeWidth="4">
        {[-60, -32, 32, 60, 0].map((lean) => (
          <path
            key={lean}
            d={`M725 ${end + 30}Q${690 + lean * 1.3} ${end - 10} ${725 + lean * 1.1} ${end - 34 + Math.abs(lean) / 3}Q${760 + lean * 1.3} ${end - 10} 725 ${end + 30}Z`}
          />
        ))}
      </g>
      <g filter="url(#sign-shade)">
        <path d={sheet} fill="url(#brass-paper)" />
        <Gold d={sheet} width={13} />
      </g>
      <g filter="url(#sign-shade)">
        <path d={TAKINGS} fill="url(#brass-green)" />
        <path d={TAKINGS} filter="url(#sign-grain)" opacity="0.4" />
        <Gold d={TAKINGS} width={17} />
      </g>
      <g filter="url(#sign-shade)">
        <path d={HEADER} fill="url(#brass-green)" />
        <path d={HEADER} filter="url(#sign-grain)" opacity="0.4" />
        <Gold d={HEADER} width={17} />
      </g>
      <BothSides bottom={bottom} end={end} />
      <g transform={mirrored}>
        <BothSides bottom={bottom} end={end} />
      </g>
      <ellipse cx={MIDDLE} cy="54" rx="72" ry="44" fill="url(#brass-green)" />
      <Gold d="M653 54A72 44 0 1 1 797 54A72 44 0 1 1 653 54Z" width={11} />
      <text className="crest" x={MIDDLE} y="79" fontSize="76">
        H
      </text>
      <g transform="translate(250 116) scale(0.68)">
        <Coins x={432} y={430} count={4} />
        <Coins x={350} y={446} count={2} />
      </g>
    </svg>
  )
})
ReportSign.displayName = "ReportSign"
