import { useMemo, useSyncExternalStore } from "react"
import type { RefugeControls } from "@/src/game/session/refuge/refugeControls"
import { restsFor } from "@/src/game/sim/spotter/gadgets"
import { GADGETS } from "@/src/game/sim/spotter/places"
import { inReach } from "@/src/game/sim/spotter/scouting"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { Needs, RefugeOver } from "@/src/game/ui/refuge/RefugeOver"
import { clockOf } from "@/src/outside/town/sim/clock"
import { mapOf } from "@/src/outside/town/sim/theMap"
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
  /** What the walker answers with in the diner. It is missing for who flies. */
  controls?: RefugeControls
  /** Sets off what is by the drone. It is missing for who walks. */
  setOff?: () => void
  again: () => void
}>

type Shown = Readonly<{
  isOut: boolean
  high: number
  map: string
  gadget?: string
  /** What could be searched from here */
  spot?: string
  /** It is another one whenever something was found out, or taken. */
  known: string
  /** In seconds */
  wait: number
  air: number | null
}>
const airOf = ({ yard, town, players }: SpotterState): number | null => {
  const night = town?.night
  if (!night) return null
  const clock = clockOf(mapOf(yard.map), { yard, night }, players[0].id)
  return clock && Math.ceil(clock.left / STEPS_PER_SECOND)
}
const createShown = (now: () => SpotterState) => {
  let last: Shown | null = null
  return (): Shown => {
    const state = now()
    const { hunt, yard, refuge } = state
    const near = inReach(state)
    const gadget = GADGETS.find(({ id }) => id === near?.gadget)
    const lies = state.town?.night?.lies ?? {}
    const known = Object.entries(hunt.known).map(
      ([id, { shown }]) => `${id} ${shown} ${lies[id]}`,
    )
    const next: Shown = {
      ...{ isOut: refuge.phase === "out", map: yard.map, air: airOf(state) },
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
  playing: { yard, now, watch, controls, setOff, again },
}: Readonly<{ playing: SpotterPlaying }>) => {
  const words = useMemo(() => createWords("en"), [])
  const getShown = useMemo(() => createShown(now), [now])
  const { isOut, wait, high, gadget, spot, air } = useSyncExternalStore(
    watch,
    getShown,
  )
  const { pictures } = yard
  return (
    <div className={`ui spotter refuge ${isOut ? "" : "at-home"}`} lang="en">
      {setOff ? (
        <Desk {...{ pictures, now, high, air, gadget, spot, wait, setOff }} />
      ) : (
        <StreetYardHud locale="en" words={words} playing={yard} />
      )}
      <div className={`yard-hud refuge-over ${setOff ? "looks-on" : ""}`}>
        {/* Out there only the pilot has the list with them. */}
        {isOut && setOff && <Needs refuge={now().refuge} />}
        <RefugeOver {...{ pictures, controls, now, watch, again }} />
      </div>
    </div>
  )
}
