import { useMemo, useSyncExternalStore } from "react"
import type { RefugeControls } from "@/src/game/session/refuge/refugeControls"
import { restsFor } from "@/src/game/sim/spotter/gadgets"
import { GADGETS } from "@/src/game/sim/spotter/places"
import { inReach } from "@/src/game/sim/spotter/scouting"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { PEOPLE, type PersonId } from "@/src/game/sim/refuge/state"
import { asOne, isFlying, walkerOf } from "@/src/game/sim/spotter/seats"
import { lineOf } from "@/src/game/ui/refuge/words"
import { Over } from "@/src/outside/combat/ui/yard/Over"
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
  /** What one answers with in the diner. */
  controls: RefugeControls
  /** Sets off what is by the drone. */
  setOff: () => void
  again: () => void
}>

const BEGINS =
  "They need more than one can carry. Talk to them. Whoever goes out by the door walks, and the other flies the drone from the desk."

type Shown = Readonly<{
  isOut: boolean
  flies: boolean
  friendAte?: boolean
  /** What the friend is being told in the diner, and by whom. */
  tells?: PersonId
  told?: string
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
const airOf = (state: SpotterState): number | null => {
  const { yard, town } = state
  const night = town?.night
  if (!night) return null
  const clock = clockOf(mapOf(yard.map), { yard, night }, walkerOf(state))
  return clock && Math.ceil(clock.left / STEPS_PER_SECOND)
}
const createShown = (now: () => SpotterState, id: string) => {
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
    const [friend] = state.players.filter((each) => each.id !== id)
    const its = friend && state.own[friend.id]
    const who = PEOPLE.find((each) => each === its?.talk?.with)
    const next: Shown = {
      ...{ flies: isFlying(state, id), friendAte: its?.ate },
      ...{ tells: who, told: who && its?.talk?.line },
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
  const { pictures, playerId } = yard
  const getShown = useMemo(() => createShown(now, playerId), [now, playerId])
  /** The diner as this player has it. */
  const own = useMemo(() => () => asOne(now(), playerId), [now, playerId])
  const { isOut, flies, tells, told, friendAte, ...desk } =
    useSyncExternalStore(watch, getShown)
  const { wait, high, gadget, spot, air } = desk
  return (
    <div className={`ui spotter refuge ${isOut ? "" : "at-home"}`} lang="en">
      {flies ? (
        <Desk {...{ pictures, now, high, air, gadget, spot, wait, setOff }} />
      ) : (
        <StreetYardHud locale="en" words={words} playing={yard} />
      )}
      <div className={`yard-hud refuge-over ${flies ? "looks-on" : ""}`}>
        {/* Out there only the pilot has the list with them. */}
        {flies && <Needs refuge={own().refuge} />}
        {tells && told && (
          <Over {...{ pictures, id: tells }} up={tells === "son" ? 1.2 : 1.85}>
            <p className="yard-line">{lineOf(told)}</p>
          </Over>
        )}
        <RefugeOver
          {...{ pictures, controls, now: own, watch, again, friendAte }}
          begins={BEGINS}
        />
      </div>
    </div>
  )
}
