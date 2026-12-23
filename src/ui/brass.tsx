/*
 * What the hotel's signs are made of, for the plaque in the corner and the report on a
 * day: see Plaque.tsx and ReportSign.tsx. Each has `Metals` in its SVG once.
 */

/** The colours of them all. */
export const Metals = () => (
  <defs>
    <linearGradient id="brass-gold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#efbd58" />
      <stop offset="0.5" stopColor="#c98a2c" />
      <stop offset="1" stopColor="#a4661b" />
    </linearGradient>
    <linearGradient id="brass-coin">
      <stop offset="0" stopColor="#c98a2c" />
      <stop offset="0.35" stopColor="#f0be57" />
      <stop offset="1" stopColor="#9a5f18" />
    </linearGradient>
    {/* Of something turned, with the light on its left */}
    <linearGradient id="brass-round">
      <stop offset="0" stopColor="#7a4a14" />
      <stop offset="0.3" stopColor="#ffe09a" />
      <stop offset="0.5" stopColor="#d99c3a" />
      <stop offset="1" stopColor="#6b3d0f" />
    </linearGradient>
    <radialGradient id="brass-green">
      <stop offset="0" stopColor="#1d4a35" />
      <stop offset="1" stopColor="#0d2a1f" />
    </radialGradient>
    <radialGradient id="brass-red">
      <stop offset="0" stopColor="#85262c" />
      <stop offset="1" stopColor="#5a151d" />
    </radialGradient>
    <radialGradient id="brass-paper">
      <stop offset="0.4" stopColor="#f8e6c6" />
      <stop offset="1" stopColor="#e5c594" />
    </radialGradient>
  </defs>
)

/** Turns what is on the left of a sign into what is on its right. */
export const MIRRORED_ABOUT = (middle: number) =>
  `matrix(-1 0 0 1 ${2 * middle} 0)`

/** An edge of round gold wire: dark, then gold, then where light falls on it. */
export const Gold = ({
  d,
  width = 18,
}: Readonly<{ d: string; width?: number }>) => (
  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} stroke="#3b220b" strokeWidth={width + 8} />
    <path d={d} stroke="url(#brass-gold)" strokeWidth={width} />
    <path
      d={d}
      stroke="#ffe3a0"
      strokeOpacity="0.75"
      strokeWidth={width * 0.22}
      transform={`translate(0 ${-width * 0.2})`}
    />
  </g>
)

export const Coins = ({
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
          fill="url(#brass-coin)"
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

/**
 * How large to write something for it to fit, as other words and languages are
 * longer: `letter` is how wide one is, for its size.
 */
export const sizeFor = (
  text: string,
  most: number,
  width: number,
  letter: number,
) => Math.min(most, width / (text.length * letter))
