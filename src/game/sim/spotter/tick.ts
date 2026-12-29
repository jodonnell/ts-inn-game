import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { isInDoor } from "@/src/outside/town/sim/leaving"
import { stepStreet } from "@/src/outside/town/sim/stepStreet"
import type { Inputs } from "@/src/shared/sim/input"
import type { Point } from "@/src/shared/sim/places"
import { phoneBy, stepDrone } from "./drone"
import { drawnTo, withHunter } from "./hunter"
import { pilotOf } from "./input"
import { LAYOUTS, layoutOf, rectsIn } from "./layouts"
import { HUNT } from "./numbers"
import type { SpotterState } from "./state"

/** The next way the world can be in which no tree grows where the walker is. */
const shifted = (layout: number, { x, y }: Point): number => {
  const next = LAYOUTS.map((_, i) => (layout + 1 + i) % LAYOUTS.length)
  const isFree = (each: number) =>
    rectsIn(each).every(
      (tree) =>
        x < tree.x - HUNT.grows ||
        x > tree.x + tree.width + HUNT.grows ||
        y < tree.y - HUNT.grows ||
        y > tree.y + tree.height + HUNT.grows,
    )
  return next.find(isFree) ?? layout
}

/** What the spotter has ring, if it is quiet by now. */
const ringing = ({ players, step, hunt }: SpotterState, inputs: Inputs) => {
  if (players.length < 2 || step < hunt.quietUntil) return undefined
  const { interactPressed } = pilotOf(inputs, players[1].id)
  return interactPressed ? phoneBy(hunt.drone) : undefined
}

/** It flies also once all is over, as whoever flies it is shown it at once: see droneForesight.ts. */
const withDrone = (state: SpotterState, inputs: Inputs): SpotterState => {
  const { players, hunt } = state
  if (players.length < 2) return state
  const drone = stepDrone(hunt.drone, pilotOf(inputs, players[1].id))
  return { ...state, hunt: { ...hunt, drone } }
}

export const tickSpotter = (
  before: SpotterState,
  inputs: Inputs,
): SpotterState => {
  const state = withDrone(before, inputs)
  const now = state.step + 1
  const { hunt } = state
  if (hunt.phase !== "out") return { ...state, step: now }
  if (state.yard.phase.kind === "lost")
    return { ...state, step: now, hunt: { ...hunt, phase: "lost" } }
  const map = layoutOf(hunt.layout)
  const stepped = stepStreet(
    map,
    { yard: state.yard, night: state.town!.night! },
    ...([state.step, inputs, hunt.loot.length <= HUNT.edgy] as const),
  )
  const there = withHunter(stepped.yard, map, now)
  const phone = ringing(state, inputs)
  const yard = phone ? drawnTo(there, phone.at, now) : there
  const [walker] = Object.values(yard.fighters)
  const loot = hunt.loot.filter((each) => farBetween(each, walker) > HUNT.takes)
  const isTaken = loot.length < hunt.loot.length
  const isHome = loot.length === 0 && isInDoor(map.home, walker)
  return {
    ...{ ...state, step: now, yard },
    town: { ...state.town!, night: stepped.night },
    hunt: {
      ...hunt,
      phase: isHome ? "home" : "out",
      loot: isTaken ? loot : hunt.loot,
      layout: isTaken ? shifted(hunt.layout, walker) : hunt.layout,
      quietUntil: phone ? now + HUNT.phone : hunt.quietUntil,
    },
  }
}
