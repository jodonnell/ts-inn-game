import { isNight, isYardOfTown } from "@/src/outside/town/sim/check"
import {
  isId,
  isRecord,
  isStep,
  keyOf,
  listOf,
  recordOf,
  whole,
} from "@/src/shared/sim/is"
import type { Point } from "@/src/shared/sim/places"
import { isWeather } from "@/src/shared/sim/weather"
import { DRONE, type Drone } from "./drone"
import { LAYOUTS } from "./layouts"
import { HUNT } from "./numbers"
import type { Hunt, SpotterState } from "./state"

/* Whether data from the other window is a round. */

const isPlace = recordOf<Point>({ x: whole(0, 1e7), y: whole(0, 1e7) })
/** Further than it ever goes in a step */
const FAST = 1e5
const isFast = whole(-FAST, FAST)
const isDrone = recordOf<Drone>({
  ...{ x: whole(0, 1e7), y: whole(0, 1e7), up: whole(0, DRONE.top) },
  goes: recordOf<Drone["goes"]>({ x: isFast, y: isFast, up: isFast }),
})
const isHunt = recordOf<Hunt>({
  phase: keyOf<Hunt["phase"]>({ out: 0, home: 0, lost: 0 }),
  loot: (data): data is Hunt["loot"] =>
    listOf(isPlace)(data) && data.length <= HUNT.loot,
  layout: whole(0, LAYOUTS.length - 1),
  quietUntil: isStep,
  drone: isDrone,
})
const arePlayers = listOf(recordOf<{ id: string }>({ id: isId }))

export const stateOf = (data: unknown): SpotterState | null => {
  if (!isRecord(data) || !isRecord(data.town)) return null
  const isRound =
    isStep(data.step) &&
    arePlayers(data.players) &&
    isYardOfTown(data.yard) &&
    isNight(data.town.night) &&
    isWeather(data.weather) &&
    isHunt(data.hunt)
  return isRound ? (data as unknown as SpotterState) : null
}
