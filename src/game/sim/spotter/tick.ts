import { isBack, tickIndoors } from "@/src/game/sim/refuge/tick"
import { stepLeaving } from "@/src/outside/town/sim/leaving"
import { blockAt } from "@/src/outside/town/sim/map/twisted"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { whatIn } from "@/src/outside/town/sim/packing"
import { stepStreet } from "@/src/outside/town/sim/stepStreet"
import { mapOf } from "@/src/outside/town/sim/theMap"
import type { Inputs } from "@/src/shared/sim/input"
import { baited } from "./baiting"
import { stepDrone } from "./drone"
import { lured, rangWith } from "./gadgets"
import { isDue, roaming, withHunters } from "./hunters"
import { pilotOf } from "./input"
import { HUNT } from "./numbers"
import { inReach, scouted } from "./scouting"
import { following, withScent } from "./scent"
import { goneAlong, shifted, trailAlong } from "./shift"
import type { SpotterState, TwistedYard } from "./state"
import { comeHome, goOutThere } from "./trip"

/** It flies also once all is over, as whoever flies it is shown it at once: see droneForesight.ts. */
const withDrone = (state: SpotterState, inputs: Inputs): SpotterState => {
  const { players, hunt } = state
  if (players.length < 2) return state
  const drone = stepDrone(hunt.drone, pilotOf(inputs, players[1].id))
  return { ...state, hunt: { ...hunt, drone } }
}

/** Whether the pilot wants something of what is under the drone. */
const isAsking = ({ players }: SpotterState, inputs: Inputs) =>
  players.length > 1 && pilotOf(inputs, players[1].id).interactPressed

/** The town elsewhere, once the walker has been between its places for long enough. */
const withShift = (
  { yard, hunt, ...state }: SpotterState,
  now: number,
): SpotterState => {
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
    hunt: {
      ...{ ...hunt, between: 0, shiftsFrom: now + every },
      scent: trailAlong(hunt.scent, yard.map, map),
    },
  }
}

/** How much the walker has in the backpack. */
const carried = (state: SpotterState, night = state.town!.night!) =>
  whatIn(night.packs[state.players[0].id] ?? []).length

export const tickSpotter = (
  before: SpotterState,
  inputs: Inputs,
): SpotterState => {
  const now = before.step + 1
  const state = withDrone(before, inputs)
  const { hunt, refuge } = state
  if (refuge.phase !== "out") return tickIndoors(state, inputs, goOutThere)
  const map = mapOf(state.yard.map)
  const { yard: led, trails } = following(state)
  const stepped = stepStreet(
    map,
    {
      yard: roaming(baited(state, led), state.step),
      night: state.town!.night!,
    },
    ...([state.step, inputs, isDue(refuge, "eyes", now)] as const),
  )
  const asked = isAsking(state, inputs) ? inReach(state) : undefined
  const rang = rangWith(state, asked?.gadget)
  const yard = lured(
    withHunters(stepped.yard as TwistedYard, refuge, now),
    rang,
    now,
  )
  const [walker] = Object.values(yard.fighters)
  const leaving = stepLeaving(map, { yard, night: stepped.night })
  const night = { ...stepped.night, ...leaving.night }
  const isTaken = carried(state, night) > carried(state)
  const next: SpotterState = {
    ...{ ...state, step: now, yard },
    town: { ...state.town!, night },
    hunt: {
      ...{ ...hunt, ...scouted(state, asked?.spot), rang, trails },
      scent: withScent(hunt.scent, walker, now),
      // It changes as soon as they are on their way again.
      shiftsFrom: isTaken ? Math.min(hunt.shiftsFrom, now) : hunt.shiftsFrom,
    },
  }
  if (yard.phase.kind === "lost")
    return now - yard.phase.since >= NIGHT.lost ? comeHome(next, "fell") : next
  return isBack(map, walker, leaving.goIn)
    ? comeHome(next, "home")
    : withShift(next, now)
}
