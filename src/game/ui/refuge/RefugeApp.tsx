import { useMemo, useSyncExternalStore } from "react"
import {
  StreetYardHud,
  type StreetPlaying,
} from "@/src/outside/town/ui/StreetYardHud"
import { createWords } from "@/src/ui/words"
import type { RefugeControls } from "@/src/game/session/refuge/refugeControls"
import type { RefugeState } from "@/src/game/sim/refuge/state"
import { RefugeOver, WayThere } from "./RefugeOver"
import "@/src/ui/ui.css"

export type RefugePlaying = Readonly<{
  yard: StreetPlaying
  controls: RefugeControls
  now: () => RefugeState
  watch: (listener: (state: RefugeState) => void) => () => void
  /** Begins the whole thing again. */
  again: () => void
}>

export const RefugeApp = ({
  playing: { yard, controls, now, watch, again },
}: Readonly<{ playing: RefugePlaying }>) => {
  const words = useMemo(() => createWords("en"), [])
  const isOut = useSyncExternalStore(watch, () => now().refuge.phase === "out")
  const { pictures } = yard
  return (
    <div className={isOut ? "ui refuge" : "ui refuge at-home"} lang="en">
      <StreetYardHud locale="en" words={words} playing={yard} />
      <div className="yard-hud refuge-over">
        <WayThere {...{ pictures, now, watch }} />
        <RefugeOver {...{ pictures, controls, now, watch, again }} />
      </div>
    </div>
  )
}
