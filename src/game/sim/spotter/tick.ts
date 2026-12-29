import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { isInDoor } from "@/src/outside/town/sim/leaving"
import { blockAt } from "@/src/outside/town/sim/map/twisted"
import { stepStreet } from "@/src/outside/town/sim/stepStreet"
import { mapOf } from "@/src/outside/town/sim/theMap"
import type { Inputs } from "@/src/shared/sim/input"
import { stepDrone } from "./drone"
import { lured, rangWith } from "./gadgets"
import { withHunter } from "./hunter"
import { pilotOf } from "./input"
import { HUNT } from "./numbers"
import { lootAt } from "./places"
import { inReach, scouted } from "./scouting"
import { goneAlong, shifted } from "./shift"
import type { SpotterState, TwistedYard } from "./state"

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
    hunt: { ...hunt, between: 0, shiftsFrom: now + every },
  }
}

export const tickSpotter = (
  before: SpotterState,
  inputs: Inputs,
): SpotterState => {
  const now = before.step + 1
  const state = withDrone(before, inputs)
  const { hunt } = state
  if (hunt.phase !== "out") return { ...state, step: now }
  if (state.yard.phase.kind === "lost")
    return { ...state, step: now, hunt: { ...hunt, phase: "lost" } }
  const map = mapOf(state.yard.map)
  const stepped = stepStreet(
    map,
    { yard: state.yard, night: state.town!.night! },
    ...([state.step, inputs, hunt.loot.length <= HUNT.edgy] as const),
  )
  const asked = isAsking(state, inputs) ? inReach(state) : undefined
  const rang = rangWith(state, asked?.gadget)
  const yard = lured(withHunter(stepped.yard as TwistedYard, now), rang, now)
  const [walker] = Object.values(yard.fighters)
  const loot = hunt.loot.filter(
    (each) => farBetween(lootAt(yard.map, each), walker) > HUNT.takes,
  )
  const isTaken = loot.length < hunt.loot.length
  const isHome = loot.length === 0 && isInDoor(map.home, walker)
  const next: SpotterState = {
    ...{ ...state, step: now, yard },
    town: { ...state.town!, night: stepped.night },
    hunt: {
      ...{ ...hunt, ...scouted(state, asked?.spot), rang },
      ...{ phase: isHome ? "home" : "out" },
      loot: isTaken ? loot : hunt.loot,
      // It changes as soon as they are on their way again.
      shiftsFrom: isTaken ? Math.min(hunt.shiftsFrom, now) : hunt.shiftsFrom,
    },
  }
  return isHome ? next : withShift(next, now)
}
