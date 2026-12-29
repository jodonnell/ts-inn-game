import { useMemo, useSyncExternalStore } from "react"
import { restsFor } from "@/src/game/sim/spotter/gadgets"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import { GADGETS } from "@/src/game/sim/spotter/places"
import { inReach } from "@/src/game/sim/spotter/scouting"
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
  /** Sets off what is by the drone. It is missing for who walks. */
  setOff?: () => void
  again: () => void
}>

type Shown = Readonly<{
  phase: string
  left: number
  high: number
  map: string
  gadget?: string
  /** What could be searched from here */
  spot?: string
  /** It is another one whenever something was found out, or taken. */
  known: string
  /** In seconds */
  wait: number
}>
const createShown = (now: () => SpotterState) => {
  let last: Shown | null = null
  return (): Shown => {
    const state = now()
    const { hunt, yard } = state
    const near = inReach(state)
    const gadget = GADGETS.find(({ id }) => id === near?.gadget)
    const { lies } = state.town!.night!
    const known = Object.entries(hunt.known).map(
      ([id, { shown }]) => `${id} ${shown} ${lies[id]}`,
    )
    const next: Shown = {
      ...{ phase: hunt.phase, left: hunt.loot.length, map: yard.map },
      ...{ high: heightOf(hunt.drone), gadget: gadget?.id },
      ...{ spot: near?.spot, known: `${hunt.scouts} ${known}` },
      wait: gadget ? Math.ceil(restsFor(state, gadget) / STEPS_PER_SECOND) : 0,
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
  playing: { yard, now, watch, setOff, again },
}: Readonly<{ playing: SpotterPlaying }>) => {
  const words = useMemo(() => createWords("en"), [])
  const getShown = useMemo(() => createShown(now), [now])
  const { phase, left, wait, high, gadget, spot } = useSyncExternalStore(
    watch,
    getShown,
  )
  return (
    <div className="ui spotter" lang="en">
      {setOff ? (
        <Desk
          {...{
            pictures: yard.pictures,
            now,
            high,
            gadget,
            spot,
            wait,
            setOff,
          }}
        />
      ) : (
        <StreetYardHud locale="en" words={words} playing={yard} />
      )}
      <p className="spotter-left" role="status">
        {left > 0
          ? `Suitcases: ${HUNT.loot - left} of ${HUNT.loot}`
          : setOff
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
