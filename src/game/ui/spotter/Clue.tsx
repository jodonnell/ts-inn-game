import { ARROW_MARKS, SIGN_MARKS } from "@/src/game/render/spotter/marks"
import {
  ARROWS,
  COLOURS,
  SIGNS,
  type ClueKind,
} from "@/src/game/sim/spotter/clues"

/* The things that clues are made of, as the pilot's desk shows them. */

const Mark = ({ name, mark }: Readonly<{ name: string; mark: string }>) => (
  <svg className="lock-sign" viewBox="0 0 24 24" role="img" aria-label={name}>
    <path d={mark} />
  </svg>
)
export const Sign = ({ sign }: Readonly<{ sign: number }>) => (
  <Mark name={SIGNS[sign]} mark={SIGN_MARKS[SIGNS[sign]]} />
)
export const Colour = ({ colour }: Readonly<{ colour: number }>) => (
  <i
    className={`lock-colour ${COLOURS[colour]}`}
    role="img"
    aria-label={COLOURS[colour]}
  >
    {/* For who can't tell them apart */}
    {COLOURS[colour][0].toUpperCase()}
  </i>
)
export const Clue = ({
  kind,
  value,
}: Readonly<{ kind: ClueKind; value: number }>) => {
  if (kind === "signs") return <Sign sign={value} />
  if (kind === "colours") return <Colour colour={value} />
  if (kind === "piles") return <b>×{value}</b>
  return <Mark name={ARROWS[value]} mark={ARROW_MARKS[ARROWS[value]]} />
}

export const CLUE_NAMES: Readonly<Record<ClueKind, string>> = {
  ...{ signs: "Signs", colours: "Coloured boxes" },
  ...{ piles: "Piles of crates", arrows: "Arrows" },
}
