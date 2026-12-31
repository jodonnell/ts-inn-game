import type { Point } from "@/src/shared/sim/places"
import { REFUGE } from "@/src/outside/town/sim/map/refuge"
import { STATION } from "@/src/outside/town/sim/map/twisted"
import { inTown } from "@/src/game/sim/refuge/places"
import {
  PEOPLE,
  type PersonId,
  type Refuge,
  type RefugeState,
  type With,
} from "@/src/game/sim/refuge/state"
import { manyOf } from "@/src/game/sim/refuge/wishes"

/* What there is to do next, for who has never played: only on the first day, and only for two. */

export type Next = "leave" | "give" | "eat" | "sleep"

/** Who hasn't got what they asked for, though it is there. */
export const stillFor = ({
  wishes,
  people,
  bag,
}: Pick<Refuge, "wishes" | "people" | "bag">): readonly PersonId[] =>
  PEOPLE.filter((who) => {
    if (!people[who].alive) return false
    const { met, wants } = wishes[who]
    return !met && bag[wants] >= manyOf(wants)
  })

export const nextOf = ({
  day,
  phase,
  wishes,
  people,
  bag,
  ate,
}: Refuge): Next | null => {
  if (day > 1) return null
  if (phase === "leaving") return "leave"
  if (phase !== "evening") return null
  if (stillFor({ wishes, people, bag }).length > 0) return "give"
  return !ate && bag.food > 0 ? "eat" : "sleep"
}

const PLACES = {
  ...{ door: REFUGE.door, station: STATION, bench: REFUGE.bench },
  ...{ fire: REFUGE.fire, bed: REFUGE.bed },
} as const satisfies Partial<Record<With, Point>>
export type SignId = keyof typeof PLACES
const SIGNS: Readonly<Record<Next, readonly SignId[]>> = {
  ...{
    leave: ["door", "station", "bench"],
    give: [],
    eat: ["fire"],
    sleep: ["bed"],
  },
}

/** Where that is done, for a sign over it. */
export const signsOf = ({
  refuge,
  yard,
}: Pick<RefugeState, "refuge" | "yard">): readonly (Point &
  Readonly<{ id: SignId }>)[] => {
  const next = nextOf(refuge)
  if (!next) return []
  return SIGNS[next].map((id) => ({ id, ...inTown(yard.map, PLACES[id]) }))
}
