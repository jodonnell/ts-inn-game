import type { Locale } from "@/src/shared/ui/locale"
import { YARD_WORDS } from "../yard/yardWords"
import { armPicture } from "./armPictures"
import type { Slot } from "./hands"
import { RAID_WORDS } from "./raidWords"
import "./raid.css"

type HotbarProps = Readonly<{
  locale: Locale
  hands: readonly Slot[]
  isLoading?: boolean
}>

/** The rounds in something, one beside the other, and the number of those in one's pockets. */
const Rounds = ({
  locale,
  slot: { loaded = 0, holds = 0, spare = 0, isHeld },
  isLoading,
}: Readonly<{ locale: Locale; slot: Slot; isLoading: boolean }>) => {
  const { loading, rounds } = YARD_WORDS[locale]
  const loads = isLoading && isHeld
  return (
    <span className="raid-loaded">
      <span
        className={loads ? "yard-rounds loading" : "yard-rounds"}
        role="img"
        aria-label={loads ? loading : rounds(loaded, holds)}
      >
        {Array.from({ length: holds }, (_, i) => (
          <i key={i} className={i < loaded ? "full" : "gone"} />
        ))}
      </span>
      <b title={RAID_WORDS[locale].spare(spare)}>{spare}</b>
    </span>
  )
}

/** The ways of a gamepad's cross that take each in hand. */
const WAYS = ["↑", "←", "→"]

/** What one has to fight with, by the keys that take it in hand, with that in hand marked. */
export const Hotbar = ({ locale, hands, isLoading = false }: HotbarProps) => {
  const { arms, hands: label } = RAID_WORDS[locale]
  return (
    <div className="raid-hotbar">
      <ol aria-label={label}>
        {hands.map((slot, i) => (
          <li key={i} aria-current={slot.isHeld ? "true" : undefined}>
            <kbd className="by-keys">{i + 1}</kbd>
            <kbd className="by-pad">{WAYS[i]}</kbd>
            <img src={armPicture(slot.arm, slot.steps)} alt={arms[slot.arm]} />
            {slot.other && (
              <img
                className="raid-other"
                src={armPicture(slot.other, slot.otherSteps)}
                alt={arms[slot.other]}
              />
            )}
            {slot.holds !== undefined && (
              <Rounds {...{ locale, slot, isLoading }} />
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}
