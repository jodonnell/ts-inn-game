import { GOOD_FOR } from "@/src/game/sim/refuge/numbers"
import type { Thing } from "@/src/game/sim/refuge/state"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { FOUND } from "@/src/outside/town/sim/gives"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import type { LootId } from "@/src/outside/town/sim/place"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { middleOf } from "@/src/shared/sim/places"
import { DRONE, gadgetBy, isDown } from "./drone"
import { GADGETS, gadgetAt } from "./places"
import type { Hunt, SpotterState } from "./state"

/*
 * What lies in cupboards and cars, and how the pilot finds out from the drone. They take nothing,
 * and who walks isn't told: for them all is as unsearched as before, unless their friend says it.
 */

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

/** What of that somebody in the diner needs now, as the list of the pilot says. */
export const neededIn = (
  state: SpotterState,
  id: string,
): readonly LootId[] => {
  const { people, dosed, warm, machine } = state.refuge
  const needs: readonly Thing[] = [
    ...(["food", "wood"] as const),
    ...(people.son.alive && !dosed && !warm ? (["medicine"] as const) : []),
    ...(machine === "dead" ? (["battery", "fuel", "metal"] as const) : []),
  ]
  return (seenIn(state, id)?.what ?? []).filter((each) => {
    const [what] = GOOD_FOR[each] ?? []
    return what !== undefined && needs.includes(what)
  })
}

const VITAL: readonly Thing[] = ["medicine", "battery", "fuel"]
/** Whether one of it is all that somebody needs, and there is little of it: so one looks out for that. */
export const isVital = (each: LootId): boolean =>
  VITAL.some((what) => GOOD_FOR[each]?.[0] === what)

type InReach = Readonly<
  { spot: string; gadget?: undefined } | { gadget: string; spot?: undefined }
>
/** What the pilot would search or set off from there: whatever is nearest. */
export const inReach = (state: SpotterState): InReach | undefined => {
  const { hunt, yard, refuge } = state
  // All of it is asleep while nobody is out there.
  if (refuge.phase !== "out") return undefined
  const { drone } = hunt
  if (drone.up > DRONE.reachesFrom || isDown(drone)) return undefined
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
    !isDown(drone) &&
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
