import { useMemo, useSyncExternalStore } from "react"
import { phoneBy } from "@/src/game/sim/spotter/drone"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import {
  StreetYardHud,
  type StreetPlaying,
} from "@/src/outside/town/ui/StreetYardHud"
import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"
import { createWords } from "@/src/ui/words"
import { Desk, heightOf } from "./Desk"
import "@/src/ui/ui.css"
import "./spotter.css"

export type SpotterPlaying = Readonly<{
  yard: StreetPlaying
  now: () => SpotterState
  watch: (listener: (state: SpotterState) => void) => () => void
  /** Has something ring by the drone. It is missing for who walks. */
  ring?: () => void
  again: () => void
}>

type Shown = Readonly<{ phase: string; left: number; wait: number }> &
  Readonly<{ high: number; phone?: string }>
const createShown = (now: () => SpotterState) => {
  let last: Shown | null = null
  return (): Shown => {
    const { hunt, step } = now()
    const { phase, loot, quietUntil, drone } = hunt
    const wait = Math.ceil(Math.max(0, quietUntil - step) / STEPS_PER_SECOND)
    const next: Shown = {
      ...{ phase, left: loot.length, wait },
      ...{ high: heightOf(drone), phone: phoneBy(drone)?.id },
    }
    const before = last
    const isSame =
      before !== null &&
      (Object.keys(next) as (keyof Shown)[]).every(
        (key) => before[key] === next[key],
      )
    return (last = isSame ? before : next)
  }
}

export const SpotterApp = ({
  playing: { yard, now, watch, ring, again },
}: Readonly<{ playing: SpotterPlaying }>) => {
  const words = useMemo(() => createWords("en"), [])
  const getShown = useMemo(() => createShown(now), [now])
  const { phase, left, wait, high } = useSyncExternalStore(watch, getShown)
  return (
    <div className="ui spotter" lang="en">
      {ring ? (
        <Desk {...{ pictures: yard.pictures, now, high, wait, ring }} />
      ) : (
        <StreetYardHud locale="en" words={words} playing={yard} />
      )}
      <p className="spotter-left" role="status">
        {left > 0
          ? `Suitcases: ${HUNT.loot - left} of ${HUNT.loot}`
          : ring
            ? "Get them home"
            : "Get home"}
      </p>
      {phase !== "out" && (
        <section className="spotter-end" role="dialog" aria-label="The end">
          <h1>{phase === "home" ? "Home." : "It got you."}</h1>
          <button type="button" onClick={again}>
            Again
          </button>
        </section>
      )}
    </div>
  )
}
