import { atHome, FIRST_DAY } from "@/src/game/sim/refuge/begin"
import { REFUGE } from "@/src/outside/town/sim/map/refuge"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import {
  FIRST_SLOTS,
  SLOTS,
  twistedId,
} from "@/src/outside/town/sim/map/twisted"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { asked } from "@/src/shared/sim/weather"
import { beginDrone } from "./drone"
import type { SpotterState } from "./state"
import { FED } from "./seats"
import { atDesk, freshHunt } from "./trip"

/** So many of these, by chance. */
const drawn = (
  seed: number,
  what: string,
  all: readonly number[],
  many: number,
) => {
  const left = [...all]
  return Array.from({ length: many }, (_, i) => {
    const [one] = left.splice(chance(seed, what, i, left.length), 1)
    return one
  })
}

/** Home is in the middle at first, and all else anywhere. */
const slotsFor = (seed: number) => {
  const [home, ...others] = FIRST_SLOTS
  const rest = Array.from({ length: SLOTS }, (_, i) => i).filter(
    (slot) => slot !== home,
  )
  return [home, ...drawn(seed, "slots", rest, others.length)]
}

/** Both begin in the diner, one of them at the desk. */
export const beginSpotter = ({
  seed,
  players,
}: Readonly<{ seed: number; players: readonly string[] }>): SpotterState => {
  const map = twistedId(slotsFor(seed))
  const begun: SpotterState = {
    step: 0,
    players: players.map((each) => ({ id: each })),
    weather: asked(seed, "dry", 0),
    yard: atHome(map, seed, players.slice(0, 1), 0, REFUGE.beside),
    town: { nights: 0, map },
    refuge: FIRST_DAY,
    hunt: { ...freshHunt(0), drone: beginDrone(mapOf(map).home.starts[0]) },
    own: Object.fromEntries(players.map((id) => [id, FED])),
  }
  return atDesk(begun, ...players.slice(1))
}
