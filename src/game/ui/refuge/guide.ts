import type { Point } from "@/src/shared/sim/places"
import { REFUGE } from "@/src/outside/town/sim/map/refuge"
import { STATION } from "@/src/outside/town/sim/map/twisted"
import { inTown } from "@/src/game/sim/refuge/places"
import {
  PEOPLE,
  type Refuge,
  type RefugeState,
  type With,
} from "@/src/game/sim/refuge/state"
import { manyOf } from "@/src/game/sim/refuge/wishes"

/* What there is to do next, for who has never played: only on the first day, and only for two. */

export type Next = "leave" | "give" | "eat" | "sleep"

export const nextOf = ({
  day,
  phase,
  wishes,
  people,
  bag,
  ate,
}: Refuge): Next | null => {
  if (!wishes || day > 1) return null
  if (phase === "leaving") return "leave"
  if (phase !== "evening") return null
  const canGive = PEOPLE.some((who) => {
    const { met, wants } = wishes[who]
    return people[who].alive && !met && bag[wants] >= manyOf(wants)
  })
  if (canGive) return "give"
  return !ate && bag.food + bag.bowl > 0 ? "eat" : "sleep"
}

const PLACES = {
  ...{ door: REFUGE.door, station: STATION },
  ...{ fire: REFUGE.fire, bed: REFUGE.bed },
} as const satisfies Partial<Record<With, Point>>
export type SignId = keyof typeof PLACES
const SIGNS: Readonly<Record<Next, readonly SignId[]>> = {
  ...{ leave: ["door", "station"], give: [], eat: ["fire"], sleep: ["bed"] },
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
