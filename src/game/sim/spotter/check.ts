import { isYard } from "@/src/outside/combat/sim/yard/check"
import { isNight } from "@/src/outside/town/sim/check"
import {
  isBoolean,
  isId,
  maybe,
  isRecord,
  isStep,
  isTrue,
  listOf,
  recordOf,
  whole,
  keyOf,
  type Is,
} from "@/src/shared/sim/is"
import { isWeather } from "@/src/shared/sim/weather"
import type { Point } from "@/src/shared/sim/places"
import { isRefuge, isShot, isTalk } from "@/src/game/sim/refuge/check"
import { DRONE, type Drone } from "./drone"
import { BLOCKS } from "@/src/outside/town/sim/map/twisted"
import { digitsOf, isPair, LONG, type ClueKind, type Puzzle } from "./clues"
import type { Lock } from "./lock"
import { GADGETS } from "./places"
import { TURN } from "@/src/outside/combat/sim/yard/geometry"
import type { Animal, Car, Hunt, Own, SpotterState, Trace, Trap } from "./state"

/* Whether data from the other window is a round. */

/** Further than it ever goes in a step */
const FAST = 1e5
const isFast = whole(-FAST, FAST)
const isDrone = recordOf<Drone>({
  ...{ x: whole(0, 1e7), y: whole(0, 1e7), up: whole(0, DRONE.top) },
  goes: recordOf<Drone["goes"]>({ x: isFast, y: isFast, up: isFast }),
  ...{ down: maybe(whole(0, DRONE.lies + DRONE.spared)), high: maybe(isTrue) },
})
const IS_POINT = { x: whole(0, 1e7), y: whole(0, 1e7) }
const isPoint = recordOf<Point>(IS_POINT)
const isLookedInto = recordOf<Hunt["known"][string]>({
  ...{ shown: whole(0, 100), took: whole(0, 1000) },
})
const isKind = keyOf<ClueKind>({ signs: 0, colours: 0, piles: 0, arrows: 0 })
const isPuzzleLike = recordOf<Puzzle>({
  kinds: (data): data is Puzzle["kinds"] =>
    listOf(isKind)(data) && data.length === 2 && isPair(data),
  shows: (data): data is Puzzle["shows"] =>
    listOf(listOf(whole(0, 5)))(data) &&
    data.length === 2 &&
    data.every((row) => row.length === LONG),
  table: listOf(whole(1, 9)),
})
/** One that has a code, and so nothing in it that there isn't. */
const isPuzzle: Is<Puzzle> = (data): data is Puzzle =>
  isPuzzleLike(data) && digitsOf(data).every((digit) => whole(1, 9)(digit))
const isLock = recordOf<Lock>({
  boards: listOf(
    recordOf<Lock["boards"][number]>({
      ...{ block: whole(1, BLOCKS.length - 1), isRead: isBoolean },
    }),
  ),
  ...{ puzzle: isPuzzle, isOpen: isBoolean, wrong: maybe(isStep) },
})
const isCar = recordOf<Car>({
  ...{ ...IS_POINT, way: whole(0, TURN) },
  ...{ from: isPoint, to: isPoint, came: isStep },
  sure: maybe(whole(0, 100)),
  stops: maybe(
    recordOf<NonNullable<Car["stops"]>>({
      ...{ since: isStep, at: isPoint, aim: whole(0, TURN) },
      ...{ out: maybe(isStep), saw: maybe(isStep) },
    }),
  ),
  leaves: maybe(isStep),
})
const isSmoke = recordOf<NonNullable<Hunt["smoke"]>>({
  ...{ ...IS_POINT, since: isStep },
})
const isHunt = recordOf<Hunt>({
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
  traps: listOf(recordOf<Trap>({ ...IS_POINT, shut: maybe(isStep) })),
  slow: (data): data is Hunt["slow"] => data === null || isPoint(data),
  ...{ slowFrom: isStep, slowShownTo: isStep },
  car: (data): data is Hunt["car"] => data === null || isCar(data),
  carFrom: isStep,
  smoke: (data): data is Hunt["smoke"] => data === null || isSmoke(data),
  animals: listOf(
    recordOf<Animal>({
      ...{ ...IS_POINT, since: maybe(isStep), way: maybe(whole(0, TURN)) },
    }),
  ),
  lock: (data): data is Hunt["lock"] => data === null || isLock(data),
})
const isOwn = recordOf<Own>({
  ...{ ate: isBoolean, talk: maybe(isTalk), shot: maybe(isShot) },
})
const areOwn = (data: unknown) =>
  isRecord(data) && Object.values(data).every(isOwn)
const arePlayers = listOf(recordOf<{ id: string }>({ id: isId }))

export const stateOf = (data: unknown): SpotterState | null => {
  if (!isRecord(data) || !isRecord(data.town)) return null
  const isRound =
    isStep(data.step) &&
    arePlayers(data.players) &&
    isYard(data.yard) &&
    data.yard.map?.startsWith("twisted ") &&
    isRefuge(data.refuge) &&
    // It is only a night while one is out there.
    (data.refuge.phase === "out"
      ? isNight(data.town.night)
      : data.town.night === undefined) &&
    isWeather(data.weather) &&
    isHunt(data.hunt) &&
    areOwn(data.own)
  return isRound ? (data as unknown as SpotterState) : null
}
