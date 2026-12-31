import { atHome, FIRST_DAY, NOTHING } from "@/src/game/sim/refuge/begin"
import { LIES_ABOUT, NONE_MADE } from "@/src/game/sim/refuge/making"
import { wishesFor } from "@/src/game/sim/refuge/wishes"
import { REFUGE } from "@/src/outside/town/sim/map/refuge"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import {
  FIRST_SLOTS,
  laidOut,
  slotOf,
  twistedId,
} from "@/src/outside/town/sim/map/twisted"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { asked } from "@/src/shared/sim/weather"
import { beginDrone } from "./drone"
import type { SpotterState } from "./state"
import { FED } from "./seats"
import { atDesk, freshHunt } from "./trip"

/** Home is in the middle at first, and all else anywhere. */
const slotsFor = (seed: number) => {
  const [home, ...others] = FIRST_SLOTS
  const stays = [home, ...others.map(() => null)]
  const drawn = (most: number, block: number) =>
    chance(seed, "slots", block, most)
  // With all but home free they always fit.
  return laidOut(stays, (slot) => slot !== slotOf(home), drawn)!
}

/** Both begin in the diner, one of them at the desk. */
export const beginSpotter = ({
  seed,
  players,
}: Readonly<{ seed: number; players: readonly string[] }>): SpotterState => {
  const map = twistedId(slotsFor(seed))
  const bag = { ...NOTHING, ...LIES_ABOUT }
  const begun: SpotterState = {
    step: 0,
    players: players.map((each) => ({ id: each })),
    weather: asked(seed, "dry", 0),
    yard: atHome(map, seed, players.slice(0, 1), 0, REFUGE.beside),
    town: { nights: 0, map },
    refuge: {
      ...FIRST_DAY,
      ...{ bag, made: NONE_MADE },
      wishes: wishesFor({ ...FIRST_DAY, bag }, seed, 1),
    },
    hunt: {
      ...freshHunt(seed, 0),
      drone: beginDrone(mapOf(map).home.starts[0]),
    },
    own: Object.fromEntries(players.map((id) => [id, FED])),
  }
  return atDesk(begun, ...players.slice(1))
}
