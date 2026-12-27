import type { Locale } from "@/src/shared/ui/locale"
import type { Hands } from "./hands"
import { RAID_WORDS } from "./raidWords"
import "./raid.css"

type HandsProps = Readonly<{ locale: Locale; hands: Hands }>

/** What to press for it: which of the two is seen goes by what they aim with. */
const Press = ({ by, pad }: Readonly<{ by: string; pad: string }>) => (
  <>
    <kbd className="by-keys">{by}</kbd>
    <kbd className="by-pad">{pad}</kbd>
  </>
)

/** What is in hand, what a key puts there, and how many bandages there are. */
export const RaidHands = ({ locale, hands }: HandsProps) => {
  const { arms, bandage, spare } = RAID_WORDS[locale]
  const { inHand, other, more, bandages } = hands
  return (
    <div className="raid-hands framed-sign">
      <p>
        <b>{arms[inHand]}</b>
        {hands.spare !== null && <span>{spare(hands.spare)}</span>}
      </p>
      {other && (
        <p className="raid-other">
          <Press by="Q" pad="Y" /> <span>{arms[other]}</span>
        </p>
      )}
      {more.length > 0 && (
        <p className="raid-other">
          <Press by="X" pad="RB" />{" "}
          <span>{more.map((kind) => arms[kind]).join(", ")}</span>
        </p>
      )}
      {bandages > 0 && (
        <p className="raid-other">
          <Press by="F" pad="LB" /> <span>{bandage}</span> × {bandages}
        </p>
      )}
    </div>
  )
}
