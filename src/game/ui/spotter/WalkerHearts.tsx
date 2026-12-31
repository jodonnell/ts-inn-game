import { Fragment, useState } from "react"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import type { Fighter } from "@/src/outside/combat/sim/yard/state"
import { Hearts } from "@/src/outside/combat/ui/yard/Hearts"
import { YARD_WORDS } from "@/src/outside/combat/ui/yard/yardWords"

/** The walker's hearts at the pilot's desk, who has to notice when one is lost. */
export const WalkerHearts = ({
  walker: { hearts, gear, blue },
}: Readonly<{ walker: Fighter }>) => {
  const all = hearts + (blue?.left ?? 0)
  const [before, setBefore] = useState(all)
  /** How many times some were lost. */
  const [hits, setHits] = useState(0)
  if (all !== before) {
    setBefore(all)
    if (all < before) setHits(hits + 1)
  }
  const most = gear?.hearts ?? YARD.fighter.hearts
  return (
    <div className="hearts">
      <Hearts
        {...{ left: hearts, most, blue }}
        label={YARD_WORDS.en.hearts(hearts, most, blue)}
      />
      {hits > 0 && (
        // Anew each time, for it to flash again
        <Fragment key={hits}>
          <i className="flash" />
          <strong className="hit" role="alert">
            HIT!
          </strong>
        </Fragment>
      )}
    </div>
  )
}
