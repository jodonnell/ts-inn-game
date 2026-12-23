import type { Hud } from "./hud"
import type { Words } from "./words"

/** The middle of it, from left to right: what is on both sides is mirrored there. */
const MIDDLE = 665

const PANEL =
  "M225 255H1105Q1125 255 1140 275Q1155 295 1180 300Q1208 310 1208 345V510Q1208 550 1170 575H160Q122 550 122 510V345Q122 310 150 300Q175 295 190 275Q205 255 225 255Z"
const MONEY_PANEL =
  "M245 590H1085Q1172 600 1172 690Q1172 740 1130 757Q1108 767 1105 787Q1097 805 1080 805H250Q233 805 225 787Q222 767 200 757Q158 740 158 690Q158 600 245 590Z"
const CREST = "M455 250L475 200C520 130 570 85 665 85S810 130 855 200L875 250Z"
const CREST_EDGE =
  "M412 206C408 178 372 180 374 208C376 240 440 248 475 200C520 130 570 85 665 85S810 130 855 200C890 248 954 240 956 208C958 180 922 178 918 206"
const TIME_PLATE =
  "M210 328H685Q688 362 724 368V492Q688 498 685 532H210Q207 498 171 492V368Q207 362 210 328Z"
const FOOT =
  "M590 880C545 845 500 828 462 842C452 882 405 874 412 846C418 826 446 834 438 852"
const H =
  "M622 158C632 138 662 138 656 162C648 196 640 222 612 216M712 138C690 146 682 186 676 208C672 224 690 222 700 208M632 184C660 172 686 184 712 174"
const LAUREL = "M600 236C574 218 566 184 576 146"
const LEAVES = [
  ...[
    [566, 162, 20],
    [588, 168, -40],
    [562, 188, 0],
    [588, 194, -55],
  ],
  ...[
    [572, 214, -20],
    [600, 216, -70],
  ],
] as const
const BELL =
  "M665 815C640 815 638 840 636 858Q634 872 626 882H704Q696 872 694 858C692 840 690 815 665 815Z"

/** An edge of round gold wire: dark, then gold, then where light falls on it. */
const Gold = ({ d, width = 18 }: Readonly<{ d: string; width?: number }>) => (
  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} stroke="#3b220b" strokeWidth={width + 8} />
    <path d={d} stroke="url(#plaque-gold)" strokeWidth={width} />
    <path
      d={d}
      stroke="#ffe3a0"
      strokeOpacity="0.75"
      strokeWidth={width * 0.22}
      transform={`translate(0 ${-width * 0.2})`}
    />
  </g>
)

const Coins = ({
  x,
  y,
  count,
}: Readonly<{ x: number; y: number; count: number }>) =>
  Array.from({ length: count }, (_, index) => {
    const top = y - index * 27
    return (
      <g key={index} stroke="#5d380e" strokeWidth="4">
        <path
          d={`M${x - 48} ${top}v24a48 20 0 0 0 96 0v-24`}
          fill="url(#plaque-coin)"
        />
        <ellipse cx={x} cy={top} rx="48" ry="20" fill="#f2c25a" />
        <ellipse
          cx={x}
          cy={top}
          rx="34"
          ry="12"
          fill="#dfa53c"
          stroke="#b67a22"
        />
      </g>
    )
  })

const Star = ({ x }: Readonly<{ x: number }>) => (
  <path
    d={`M${x} 403Q${x + 5} 425 ${x + 26} 430Q${x + 5} 435 ${x} 457Q${x - 5} 435 ${x - 26} 430Q${x - 5} 425 ${x} 403Z`}
    fill="#7d2430"
  />
)

const mirrored = `matrix(-1 0 0 1 ${2 * MIDDLE} 0)`

/** All of it that never changes. */
const Frame = () => (
  <>
    <defs>
      <linearGradient id="plaque-gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#efbd58" />
        <stop offset="0.5" stopColor="#c98a2c" />
        <stop offset="1" stopColor="#a4661b" />
      </linearGradient>
      <linearGradient id="plaque-coin">
        <stop offset="0" stopColor="#c98a2c" />
        <stop offset="0.35" stopColor="#f0be57" />
        <stop offset="1" stopColor="#9a5f18" />
      </linearGradient>
      <radialGradient id="plaque-green">
        <stop offset="0" stopColor="#1d4a35" />
        <stop offset="1" stopColor="#0d2a1f" />
      </radialGradient>
      <radialGradient id="plaque-red">
        <stop offset="0" stopColor="#85262c" />
        <stop offset="1" stopColor="#5a151d" />
      </radialGradient>
      <radialGradient id="plaque-paper">
        <stop offset="0.4" stopColor="#f8e6c6" />
        <stop offset="1" stopColor="#e5c594" />
      </radialGradient>
    </defs>
    <g>
      <Gold d={FOOT} width={14} />
      <g transform={mirrored}>
        <Gold d={FOOT} width={14} />
      </g>
    </g>
    <path d={CREST} fill="url(#plaque-red)" />
    <path d={PANEL} fill="url(#plaque-green)" />
    <Gold d={PANEL} />
    <ellipse cx={MIDDLE} cy="228" rx="112" ry="40" fill="#6d1c23" />
    <Gold d={CREST_EDGE} />
    <g fill="none" stroke="#f0c469" strokeLinecap="round">
      <path d={H} strokeWidth="11" />
      {[undefined, mirrored].map((transform) => (
        <g key={transform ?? "left"} transform={transform}>
          <path d={LAUREL} strokeWidth="4" />
          {LEAVES.map(([x, y, turn]) => (
            <ellipse
              key={`${x} ${y}`}
              cx={x}
              cy={y}
              rx="5"
              ry="11"
              fill="#f0c469"
              stroke="none"
              transform={`rotate(${-turn} ${x} ${y})`}
            />
          ))}
        </g>
      ))}
    </g>
    <path d={TIME_PLATE} fill="url(#plaque-paper)" />
    <Gold d={TIME_PLATE} width={12} />
    <Star x={229} />
    <Star x={671} />
    <path
      d="M762 500H1172V545Q1172 560 1152 560L1125 552L1090 560L1050 552L1010 560L966 552L920 560L880 552L840 560L805 552L782 560Q762 560 762 545Z"
      fill="#862a35"
    />
    <path
      d="M762 306L790 296L830 302L880 295L930 302L985 295L1040 302L1100 295L1140 303L1172 298V508L1150 522H784L762 508Z"
      fill="url(#plaque-paper)"
      stroke="#8a6238"
      strokeWidth="3"
    />
    {/* Bent a little, as a gradient isn't drawn on a quite straight line. */}
    <Gold d="M850 226Q842 270 850 314" width={20} />
    <Gold d="M1073 226Q1065 270 1073 314" width={20} />
    {["M176 612a22 22 0 1 0 -8 22", "M1154 612a22 22 0 1 1 8 22"].map((d) => (
      <Gold key={d} d={d} width={14} />
    ))}
    <path d={MONEY_PANEL} fill="url(#plaque-green)" />
    <Gold d={MONEY_PANEL} />
    {[232, 1098].map((x) => (
      <circle
        key={x}
        cx={x}
        cy="757"
        r="14"
        fill="url(#plaque-gold)"
        stroke="#3b220b"
        strokeWidth="4"
      />
    ))}
    <Coins x={418} y={704} count={3} />
    <Coins x={358} y={724} count={2} />
    <circle
      cx={MIDDLE}
      cy="860"
      r="80"
      fill="url(#plaque-red)"
      stroke="#3f0d13"
      strokeWidth="6"
    />
    <circle
      cx={MIDDLE}
      cy="860"
      r="66"
      fill="none"
      stroke="#9b3a40"
      strokeWidth="4"
    />
    <g fill="url(#plaque-gold)" stroke="#4a2a0c" strokeWidth="3">
      <circle cx={MIDDLE} cy="811" r="9" />
      <circle cx={MIDDLE} cy="896" r="10" />
      <path d={BELL} />
    </g>
  </>
)

/**
 * How large to write something for it to fit, as other words and languages are
 * longer: `letter` is how wide one is, for its size.
 */
const sizeFor = (text: string, most: number, width: number, letter: number) =>
  Math.min(most, width / (text.length * letter))

/** The time, the date and the money, on a plaque like those of old hotels. */
export const Plaque = ({
  clock,
  money,
  words,
}: Readonly<{
  clock: NonNullable<Hud["clock"]>
  money: number
  words: Words
}>) => {
  const weekday = words.weekday(clock)
  const day = words.dayOfSeason(clock)
  const amount = words.money(money)
  return (
    <div className="clock">
      <p className="read-out">
        {words.date(clock)} <time>{words.time(clock)}</time> {amount}
      </p>
      <svg viewBox="100 60 1130 890" aria-hidden="true">
        <Frame />
        <text x="450" y="482" fontSize="155">
          {words.time(clock)}
        </text>
        <text
          className="weekday"
          x="967"
          y="402"
          fontSize={sizeFor(weekday, 76, 370, 0.68)}
        >
          {weekday}
        </text>
        <text
          className="day"
          x="967"
          y="486"
          fontSize={sizeFor(day, 90, 370, 0.45)}
        >
          {day}
        </text>
        <text
          className="money"
          x="790"
          y="744"
          fontSize={sizeFor(amount, 150, 580, 0.5)}
        >
          {amount}
        </text>
      </svg>
    </div>
  )
}
