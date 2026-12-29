import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import { FOUND, GOES_WITH } from "@/src/outside/town/sim/gives"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import type { LootId, TownMap } from "@/src/outside/town/sim/place"
import type { Night } from "@/src/outside/town/sim/state"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { middleOf } from "@/src/shared/sim/places"
import { DRONE, gadgetBy } from "./drone"
import { GADGETS, gadgetAt } from "./places"
import type { Hunt, SpotterState } from "./state"

/*
 * What lies in cupboards and cars, and how the pilot finds out from the drone. They take nothing,
 * and who walks isn't told: for them all is as unsearched as before, unless their friend says it.
 */

/** Only what is of use here, and how often it is that */
const OF_USE = {
  ...{ cartridges: 5, bandage: 4, shells: 2, nails: 2 },
  ...{ shotgun: 1, nailer: 1 },
} as const satisfies Partial<Record<LootId, number>>
const DRAWN = Object.entries(OF_USE).flatMap(([what, often]) =>
  Array.from({ length: often }, () => what as LootId),
)
/** Of a hundred things so many have something in them, and of those so many a second one. */
const [HAS, MORE] = [60, 40]

export const lyingIn = ({ spots }: TownMap, seed: number): Night["lies"] =>
  Object.fromEntries(
    spots.flatMap(({ id }) => {
      if (chance(seed, `has ${id}`, 0, 100) >= HAS) return []
      const many = chance(seed, `more ${id}`, 0, 100) < MORE ? 2 : 1
      const all = Array.from(
        { length: many },
        (_, i) => DRAWN[chance(seed, `what ${id}`, i, DRAWN.length)],
      ).flatMap((what): LootId[] => {
        const more = GOES_WITH[what]
        return more ? [what, more] : [what]
      })
      return [[id, [...new Set(all)]]]
    }),
  )

/** What the pilot knows to be in there now, or null if they haven't looked. */
export const seenIn = (
  { hunt, town }: SpotterState,
  id: string,
): Readonly<{ what: readonly LootId[]; isDone: boolean }> | null => {
  const known = hunt.known[id]
  if (!known) return null
  const all = town!.night!.lies[id] ?? []
  return {
    what: all.slice(0, known.shown).filter((each) => each !== null),
    isDone: known.shown >= all.length,
  }
}

type InReach = Readonly<
  { spot: string; gadget?: undefined } | { gadget: string; spot?: undefined }
>
/** What the pilot would search or set off from there: whatever is nearest. */
export const inReach = (state: SpotterState): InReach | undefined => {
  const { hunt, yard } = state
  const { drone } = hunt
  if (drone.up > DRONE.reachesFrom) return undefined
  const gadget = gadgetBy(yard.map, drone)
  let least: number = DRONE.searches
  let best: InReach | undefined
  if (gadget) {
    const far = farBetween(gadgetAt(yard.map, GADGETS.indexOf(gadget)), drone)
    best = { gadget: gadget.id }
    least = Math.min(least, far)
  }
  for (const spot of mapOf(yard.map).spots) {
    const far = farBetween(middleOf(spot), drone)
    if (far >= least || seenIn(state, spot.id)?.isDone) continue
    ;[best, least] = [{ spot: spot.id }, far]
  }
  return best
}

/** Whether the drone is still where it can look into that. */
const isOver = ({ yard, hunt: { drone } }: SpotterState, id: string) => {
  const spot = mapOf(yard.map).spots.find((each) => each.id === id)
  return (
    spot !== undefined &&
    drone.up <= DRONE.reachesFrom &&
    farBetween(middleOf(spot), drone) < DRONE.searches
  )
}

/** One more step of it, with what the pilot has just asked for, if anything. */
export const scouted = (
  state: SpotterState,
  asked: string | undefined,
): Pick<Hunt, "known" | "scouts"> => {
  const { known } = state.hunt
  if (asked !== undefined)
    return {
      scouts: asked,
      known: { ...known, [asked]: known[asked] ?? { shown: 0, took: 0 } },
    }
  const { scouts } = state.hunt
  if (scouts === null) return { known, scouts }
  if (!isOver(state, scouts) || seenIn(state, scouts)?.isDone)
    return { known, scouts: null }
  const { shown, took } = known[scouts]
  const next = state.town!.night!.lies[scouts][shown]
  const isFound =
    next === null || took + 1 >= NIGHT.uncovers[FOUND[next].rarity]
  return {
    scouts,
    known: {
      ...known,
      [scouts]: isFound
        ? { shown: shown + 1, took: 0 }
        : { shown, took: took + 1 },
    },
  }
}
