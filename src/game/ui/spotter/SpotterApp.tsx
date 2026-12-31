import { useMemo, useSyncExternalStore } from "react"
import type { RefugeControls } from "@/src/game/session/refuge/refugeControls"
import { liesFor } from "@/src/game/sim/spotter/drone"
import { restsFor } from "@/src/game/sim/spotter/gadgets"
import { GADGETS } from "@/src/game/sim/spotter/places"
import { inReach } from "@/src/game/sim/spotter/scouting"
import type { Lock } from "@/src/game/sim/spotter/lock"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import { shiftLight, type ShiftLight } from "@/src/game/sim/spotter/shift"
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
import { MENU_WORDS } from "./menuWords"
import { Bandages, bandagesOf } from "./Bandages"
import { isAtLocked } from "@/src/game/sim/spotter/lock"
import { Lockpad, newsOf } from "./Lockpad"
import { Desk, heightOf } from "./Desk"
import { Notes } from "./Notes"
import { nameOf, otherName } from "./players"
import type { Says } from "@/src/game/sim/spotter/helper/state"
import { createSaying } from "./words"
import "@/src/shared/ui/ui.css"
import "./spotter.css"

export type SpotterPlaying = Readonly<{
  yard: StreetPlaying
  now: () => SpotterState
  watch: (listener: (state: SpotterState) => void) => () => void
  /** What one answers with in the diner. */
  controls: RefugeControls
  /** Sets off what is by the drone. */
  setOff: () => void
  /** Whether that waits for a moment, as one has just searched. */
  isHeld: () => boolean
  /** Gives the code of the door. */
  say: (choice: string) => void
  again: () => void
  /** Who does the other job, for who plays alone. */
  helper?: Readonly<{
    says: (state: SpotterState) => Says | null
    send: (to: "here" | "home") => void
  }>
}>

type Shown = Readonly<{
  /** What the helper says now. */
  said: string | null
  isOut: boolean
  flies: boolean
  friendAte?: boolean
  /** Who is somebody else, for as long as one has to learn who is who. */
  friend?: string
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
  isHeld: boolean
  air: number | null
  /** It is another one whenever the walker loses a heart, or gets one. */
  hearts: string
  light: ShiftLight
  /** What the walker has left to throw. */
  smokes: number
  bandages: number
  bandageUse: ReturnType<typeof bandagesOf>["bandageUse"]
  /** For how many seconds the drone lies there yet: zero while it flies. */
  lies: number
  /** It is another one whenever something about it changes. */
  lock: Lock | null
  /** For how many seconds it takes no code yet, after a wrong one. */
  rests: number
  /** What the walker is told of it. */
  news: string | null
}>
const airOf = (state: SpotterState): number | null => {
  const { yard, town } = state
  const night = town?.night
  if (!night) return null
  const clock = clockOf(mapOf(yard.map), { yard, night }, walkerOf(state))
  return clock && Math.ceil(clock.left / STEPS_PER_SECOND)
}
/** Over the network it is another one in each answer, also if nothing of it is. */
const isLike = (one: Lock | null | undefined, other: Lock | null) =>
  one !== undefined && JSON.stringify(one) === JSON.stringify(other)

const restsOf = (lock: Lock | null, now: number) =>
  lock?.wrong === undefined
    ? 0
    : Math.max(
        0,
        Math.ceil((lock.wrong + HUNT.lock.rests - now) / STEPS_PER_SECOND),
      )

const createShown = (
  { now, helper, isHeld }: Pick<SpotterPlaying, "now" | "helper" | "isHeld">,
  id: string,
) => {
  let last: Shown | null = null
  const saying = createSaying()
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
    const walker = yard.fighters[walkerOf(state)]
    const who = PEOPLE.find((each) => each === its?.talk?.with)
    const says = helper?.says(state)
    const next: Shown = {
      said: says
        ? saying(says, yard.fighters[walkerOf(state)], state.step)
        : null,
      ...{ flies: isFlying(state, id), friendAte: its?.ate },
      friend:
        refuge.day === 1 && refuge.phase !== "out" ? friend?.id : undefined,
      ...{ tells: who, told: who && its?.talk?.line },
      ...{ isOut: refuge.phase === "out", map: yard.map, air: airOf(state) },
      hearts: `${walker?.hearts} ${walker?.blue?.left}`,
      light: shiftLight(state),
      smokes: refuge.made.smokes,
      ...bandagesOf(yard.fighters[id]),
      ...{ high: heightOf(hunt.drone), gadget: gadget?.id },
      ...{ spot: near?.spot, known: `${hunt.scouts} ${known}` },
      lock: isLike(last?.lock, hunt.lock) ? last!.lock : hunt.lock,
      news:
        refuge.phase === "out" && yard.phase.kind !== "lost"
          ? newsOf(
              hunt.lock,
              state.step - refuge.since,
              helper ? "your helper" : otherName(id),
              isAtLocked(state),
            )
          : null,
      rests: restsOf(hunt.lock, state.step),
      isHeld: isHeld(),
      lies: Math.ceil(liesFor(hunt.drone) / STEPS_PER_SECOND),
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
  playing: { yard, now, watch, controls, setOff, isHeld, say, again, helper },
}: Readonly<{ playing: SpotterPlaying }>) => {
  const { pictures, playerId } = yard
  const other = otherName(playerId)
  const getShown = useMemo(
    () => createShown({ now, helper, isHeld }, playerId),
    [now, playerId, helper, isHeld],
  )
  /** The diner as this player has it. */
  const own = useMemo(() => () => asOne(now(), playerId), [now, playerId])
  const { isOut, flies, said, tells, told, friendAte, friend, ...desk } =
    useSyncExternalStore(watch, getShown)
  const { news, wait, high, gadget, spot, air, light, lies, lock } = desk
  return (
    <div className={`ui spotter refuge ${isOut ? "" : "at-home"}`} lang="en">
      {flies ? (
        <>
          <Desk
            {...{ pictures, now, high, air, light, gadget, spot, wait, lies }}
            isHeld={desk.isHeld}
            setOff={setOff}
            send={helper?.send}
            walks={helper ? "Your helper" : other}
          />
          {lock && (
            <Lockpad
              {...{ lock, say, rests: desk.rests }}
              isTold={helper !== undefined}
            />
          )}
          {/* A helper's clues are on the keypad once they were read. */}
          {lock && !lock.isOpen && !helper && (
            <Notes kinds={lock.puzzle.kinds} friend={other} />
          )}
        </>
      ) : (
        <>
          <StreetYardHud words={MENU_WORDS} playing={yard} />
          {isOut && desk.smokes > 0 && (
            <p className="smokes">
              <kbd>G</kbd> Smoke ×{desk.smokes}
            </p>
          )}
          {isOut && <Bandages {...desk} />}
          {news !== null && (
            <p className="lock-news" role="status">
              {news}
            </p>
          )}
        </>
      )}
      <div className={`yard-hud refuge-over ${flies ? "looks-on" : ""}`}>
        {said !== null && (
          <p className="helper-says" role="status" aria-label="Your helper">
            {said}
          </p>
        )}
        {/* Out there only the pilot has the list with them. */}
        {flies && <Needs refuge={own().refuge} />}
        {friend && (
          <Over {...{ pictures, id: friend }} up={1.85}>
            <p className="refuge-name">
              {helper ? "Your helper" : nameOf(friend)}
            </p>
          </Over>
        )}
        {tells && told && (
          <Over {...{ pictures, id: tells }} up={tells === "son" ? 1.2 : 1.85}>
            <p className="yard-line">{lineOf(told)}</p>
          </Over>
        )}
        <RefugeOver
          {...{ pictures, controls, now: own, watch, again }}
          // A helper needs nothing.
          friendAte={helper ? undefined : friendAte}
          friend={other}
          isGuest={yard.menu?.role === "guest"}
        />
      </div>
    </div>
  )
}
