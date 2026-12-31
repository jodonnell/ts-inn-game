import { isBack } from "@/src/game/sim/refuge/tick"
import { stepLeaving } from "@/src/outside/town/sim/leaving"
import { blockAt } from "@/src/outside/town/sim/map/twisted"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { stepStreet } from "@/src/outside/town/sim/stepStreet"
import { mapOf } from "@/src/outside/town/sim/theMap"
import type { Inputs } from "@/src/shared/sim/input"
import { baited, knocked } from "./baiting"
import { crewLed, withoutLoot } from "./crew"
import { stepDrone } from "./drone"
import { lured, rangWith } from "./gadgets"
import { isDue, roaming, withHunters } from "./hunters"
import { pilotOf } from "./input"
import { isLocked, stepLock } from "./lock"
import { HUNT } from "./numbers"
import { inReach, scouted } from "./scouting"
import { following, withScent } from "./scent"
import { pilotIn, walkerOf } from "./seats"
import { stepIndoors } from "./indoors"
import { dropsAlong, goneAlong, shifted, trailAlong } from "./shift"
import { hiding, isHidden, unhidden, withSmoke } from "./smoke"
import type { SpotterState, TwistedYard } from "./state"
import { comeHome } from "./trip"
import { heldInput, isHeld, withUnseen } from "./unseen"
import { withWays } from "./ways"

const withDrone = (state: SpotterState, inputs: Inputs): SpotterState => {
  const { hunt } = state
  const pilot = pilotIn(state)
  if (pilot === undefined) return state
  const drone = stepDrone(hunt.drone, pilotOf(inputs, pilot))
  return { ...state, hunt: { ...hunt, drone } }
}

/** Whether the pilot wants something of what is under the drone. */
const isAsking = (state: SpotterState, inputs: Inputs) =>
  pilotOf(inputs, pilotIn(state) ?? "").interactPressed

/** The town elsewhere, once the walker has been between its places for long enough. */
const withShift = (
  { yard, hunt, ...state }: SpotterState,
  now: number,
): SpotterState => {
  const { town } = state
  const [walker] = Object.values(yard.fighters)
  const between = blockAt(yard.map, walker) < 0 ? hunt.between + 1 : 0
  const { every, between: most } = HUNT.shifts
  if (between < most || now < hunt.shiftsFrom)
    return { ...state, yard, hunt: { ...hunt, between } }
  const map = shifted(yard.map, walker, yard.seed, now)
  // If too much of it can be seen from there, it does so a little later.
  if (map === yard.map) return { ...state, yard, hunt: { ...hunt, between: 0 } }
  return {
    ...{ ...state, yard: goneAlong(yard, map) },
    town: town && {
      ...town,
      night: town.night && dropsAlong(town.night, yard.map, map),
    },
    hunt: {
      ...{ ...hunt, between: 0, shiftsFrom: now + every },
      scent: trailAlong(hunt.scent, yard.map, map),
    },
  }
}

const unmoved = (leaves: Readonly<Record<string, number>>) =>
  Object.fromEntries(Object.keys(leaves).map((id) => [id, 0]))

/** Whoever runs into the door while it is locked stays before it. */
const keptOut = (state: SpotterState, yard: TwistedYard): TwistedYard => {
  if (!isLocked(state)) return yard
  const id = walkerOf(state)
  const map = mapOf(yard.map)
  const [was, is] = [state.yard.fighters[id], yard.fighters[id]]
  if (isBack(map, was, []) || !isBack(map, is, [])) return yard
  const fighters = { ...yard.fighters, [id]: { ...is, x: was.x, y: was.y } }
  return { ...yard, fighters }
}

export const tickSpotter = (
  before: SpotterState,
  inputs: Inputs,
): SpotterState => {
  const now = before.step + 1
  if (before.refuge.phase !== "out") return stepIndoors(before, inputs)
  const state = withSmoke(withDrone(before, inputs), inputs)
  const isCovered = isHidden(state)
  const { hunt, refuge } = state
  const map = mapOf(state.yard.map)
  const { yard: led, trails } = following(state)
  const id = walkerOf(state)
  const does = isHeld(state)
    ? { ...inputs, [id]: heldInput(pilotOf(inputs, id)) }
    : inputs
  const stepped = stepStreet(
    map,
    {
      yard: hiding(
        crewLed(state, roaming(baited(state, led), state.step)),
        isCovered,
      ),
      night: state.town!.night!,
    },
    ...([state.step, does, isDue(refuge, "eyes", now)] as const),
  )
  const street = isCovered
    ? unhidden(stepped.yard as TwistedYard)
    : (stepped.yard as TwistedYard)
  const asked = isAsking(state, inputs) ? inReach(state) : undefined
  const rang = rangWith(state, asked?.gadget)
  const { yard: haunted, hunt: unseen } = withUnseen(
    state,
    lured(withHunters(keptOut(state, street), refuge, now), rang, now),
    now,
  )
  const { yard: about, hunt: ways } = withWays(state, haunted, now)
  const typed = pilotOf(inputs, pilotIn(state) ?? "").choice
  const { yard, lock } = stepLock({ yard: about, hunt }, typed, now)
  const [walker] = Object.values(yard.fighters)
  const leaving = stepLeaving(map, { yard, night: stepped.night })
  const isShut = lock !== null && !lock.isOpen
  const night = {
    ...stepped.night,
    // Nobody is on their way in while it is locked.
    leaves: isShut ? unmoved(leaving.night.leaves) : leaving.night.leaves,
  }
  const next: SpotterState = {
    ...{ ...state, step: now, yard },
    town: { ...state.town!, night: withoutLoot(night) },
    hunt: {
      ...{
        ...hunt,
        ...scouted(state, asked?.spot),
        rang,
        trails,
        ...unseen,
        ...ways,
        lock,
      },
      drone: knocked(state, yard),
      scent: isCovered ? hunt.scent : withScent(hunt.scent, walker, now),
    },
  }
  if (yard.phase.kind === "lost")
    return now - yard.phase.since >= NIGHT.lost ? comeHome(next, "fell") : next
  return !isShut && isBack(map, walker, leaving.goIn)
    ? comeHome(next, "home")
    : withShift(next, now)
}
