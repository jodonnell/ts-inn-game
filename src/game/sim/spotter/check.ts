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
import { isWeather } from "@/src/shared/sim/weather"
import { DRONE, type Drone } from "./drone"
import { HUNT } from "./numbers"
import { GADGETS, HIDES } from "./places"
import type { Hunt, SpotterState, Trace } from "./state"

/* Whether data from the other window is a round. */

/** Further than it ever goes in a step */
const FAST = 1e5
const isFast = whole(-FAST, FAST)
const isDrone = recordOf<Drone>({
  ...{ x: whole(0, 1e7), y: whole(0, 1e7), up: whole(0, DRONE.top) },
  goes: recordOf<Drone["goes"]>({ x: isFast, y: isFast, up: isFast }),
})
const isLookedInto = recordOf<Hunt["known"][string]>({
  ...{ shown: whole(0, 100), took: whole(0, 1000) },
})
const isHunt = recordOf<Hunt>({
  phase: keyOf<Hunt["phase"]>({ out: 0, home: 0, lost: 0 }),
  loot: (data): data is Hunt["loot"] =>
    listOf(whole(0, HIDES.length - 1))(data) && data.length <= HUNT.loot,
  rang: (data): data is Hunt["rang"] =>
    isRecord(data) &&
    Object.entries(data).every(
      ([id, at]) => GADGETS.some((each) => each.id === id) && isStep(at),
    ),
  known: (data): data is Hunt["known"] =>
    isRecord(data) && Object.values(data).every(isLookedInto),
  scouts: (data): data is Hunt["scouts"] =>
    data === null || typeof data === "string",
  ...{ shiftsFrom: isStep, between: isStep },
  scent: listOf(
    recordOf<Trace>({ x: whole(0, 1e7), y: whole(0, 1e7), at: isStep }),
  ),
  trails: (data): data is Hunt["trails"] => data === null || isStep(data),
  drone: isDrone,
})
const arePlayers = listOf(recordOf<{ id: string }>({ id: isId }))

export const stateOf = (data: unknown): SpotterState | null => {
  if (!isRecord(data) || !isRecord(data.town)) return null
  const isRound =
    isStep(data.step) &&
    arePlayers(data.players) &&
    isYardOfTown(data.yard) &&
    data.yard.map?.startsWith("twisted ") &&
    isNight(data.town.night) &&
    isWeather(data.weather) &&
    isHunt(data.hunt)
  return isRound ? (data as unknown as SpotterState) : null
}
