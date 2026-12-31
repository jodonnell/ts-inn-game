import { HEARTS } from "@/src/game/sim/refuge/wishes"
import { TEXT } from "./words"

/** How much somebody likes the two. */
export const Hearts = ({ many }: Readonly<{ many: number }>) => (
  <span className="refuge-hearts" role="img" aria-label={TEXT.hearts(many)}>
    {Array.from({ length: HEARTS.most }, (_, i) => (
      <i key={i} data-is-full={i < many}>
        ♥
      </i>
    ))}
  </span>
)
