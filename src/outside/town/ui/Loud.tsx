import type { CSSProperties } from "react"
import type { Loudness } from "@/src/outside/town/sim/carrying"
import type { TownWords } from "./townWords"

/** Which of the words fits: the first is for an empty backpack alone, the last for a full one. */
const levelOf = ({ is, most }: Loudness, words: number) =>
  is === 0
    ? 0
    : 1 + Math.floor(((is - 1) * (words - 2)) / Math.max(1, most - 1))

/** How loud one is with what one carries: a mark for each step of it, and in words too. */
export const Loud = ({
  loud,
  text,
  isSaid = false,
}: Readonly<{ loud: Loudness; text: TownWords; isSaid?: boolean }>) => {
  const { name, levels } = text.loud
  const says = `${name}: ${levels[levelOf(loud, levels.length)]}`
  return (
    <div className="town-loud" role="img" aria-label={says}>
      <span>
        {Array.from({ length: loud.most }, (_, i) => (
          <i
            key={i}
            data-is-on={i < loud.is}
            style={{ "--at": (i + 1) / loud.most } as CSSProperties}
          />
        ))}
      </span>
      {isSaid && says}
    </div>
  )
}
