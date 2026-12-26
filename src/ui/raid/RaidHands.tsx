import type { Locale } from "../words"
import type { Hands } from "./hands"
import { RAID_WORDS } from "./raidWords"
import "./raid.css"

type HandsProps = Readonly<{ locale: Locale; hands: Hands }>

/** What is in hand, what a key puts there, and how many bandages there are. */
export const RaidHands = ({ locale, hands }: HandsProps) => {
  const { arms, bandage, spare } = RAID_WORDS[locale]
  const { inHand, other, more, bandages } = hands
  return (
    <div className="raid-hands">
      <p>
        <b>{arms[inHand]}</b>
        {hands.spare !== null && <span>{spare(hands.spare)}</span>}
      </p>
      {other && (
        <p className="raid-other">
          <kbd>Q</kbd> <span>{arms[other]}</span>
        </p>
      )}
      {more.length > 0 && (
        <p className="raid-other">
          <kbd>X</kbd> <span>{more.map((kind) => arms[kind]).join(", ")}</span>
        </p>
      )}
      {bandages > 0 && (
        <p className="raid-other">
          <kbd>F</kbd> <span>{bandage}</span> × {bandages}
        </p>
      )}
    </div>
  )
}
