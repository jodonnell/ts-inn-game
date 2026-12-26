import { useEffect, useState } from "react"
import type { Controls } from "@/src/session/controls"
import { CONFIG } from "@/src/sim/config"
import type { Words } from "./words"

/**
 * Tells for a moment that a cheat worked, for where the sum of money doesn't show.
 * Each press has a sign of its own, for it to begin anew.
 */
export const Cheated = ({
  controls: { watchPresses },
  words,
}: Readonly<{ controls: Pick<Controls, "watchPresses">; words: Words }>) => {
  const [presses, setPresses] = useState(0)
  useEffect(
    () =>
      watchPresses((action) => {
        if (action === "cheat") setPresses((before) => before + 1)
      }),
    [watchPresses],
  )
  return (
    <div className="cheated" aria-live="polite">
      {presses > 0 && (
        <p key={presses} className="note">
          +{words.money(CONFIG.cheatGives)}
        </p>
      )}
    </div>
  )
}
