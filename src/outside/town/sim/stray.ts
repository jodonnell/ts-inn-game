import {
  fightingOf,
  type FightingInputs,
} from "@/src/outside/combat/sim/yard/input"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import { middleOf, type Point } from "@/src/shared/sim/places"
import { canFree, stepBaker } from "./baker"
import { NIGHT } from "./numbers"
import { TILE, type TownMap } from "./place"
import { reachableIn } from "./reachable"
import { isAtRest } from "./searching"
import type { Night, Stray } from "./state"
import type { Street } from "./stepStreet"
import { arenasOf } from "./arenas"

/*
 * A guest of the inn who went for a short walk and sits out there now, near it. They are helped
 * up, and then come along as the baker does. Who has them out here, and what comes of it, is up
 * to the game at the inn.
 */

export const STRAY = {
  /** They sit so many tiles from the inn's door at least, and at most, */
  ...{ from: 9, to: 22 },
  /** and so far from anything else that E does something with. */
  clear: 2.5,
  /** They aren't seen to come or go: nobody is as near as this then, in tiles. */
  near: 8,
  /** For so many steps one holds E to help them up. */
  helped: NIGHT.baker.helped,
} as const

/** Where somebody sits on a day, by its number. */
export const strayPlace = (map: TownMap, seed: number): Point => {
  const [door] = map.home.starts
  const isIn = (at: Point, { x, y, width, height }: TownMap["home"]["door"]) =>
    at.x >= x && at.x <= x + width && at.y >= y && at.y <= y + height
  const all = reachableIn(map).filter((at) => {
    const far = farBetween(at, door) / TILE
    return (
      far >= STRAY.from &&
      far <= STRAY.to &&
      map.buildings.every(({ area }) => !isIn(at, area)) &&
      [
        ...map.spots.map(middleOf),
        ...(map.cars ?? []).map(({ cap }) => cap),
      ].every((each) => farBetween(each, at) > STRAY.clear * TILE)
    )
  })
  return all.length > 0 ? all[chance(seed, "stray", 0, all.length)] : door
}

export const strayAt = (
  { x, y }: Point,
  who: Pick<Stray, "id" | "look">,
  step: number,
): Stray => ({
  ...{ ...who, x, y, sits: { x, y } },
  ...{ way: 0, does: "waits", since: step, helped: 0 },
})

/** The street after a step, with who sits there. */
export const withStray = (
  map: TownMap,
  street: Street,
  inputs: FightingInputs,
  now: number,
): Street => {
  const { yard, night } = street
  const { stray } = night
  if (!stray || yard.phase.kind === "lost") return street
  const holds = Object.keys(yard.fighters).filter(
    (id) =>
      canFree(stray, yard.fighters[id]) &&
      isAtRest(yard.fighters[id], fightingOf(inputs, id)),
  )
  const next = stepBaker(
    ...([stray, stray.sits, arenasOf(map).ways, yard, holds] as const),
    ...([now, YARD] as const),
  )
  // It is who they were, with whatever has changed.
  return next === stray
    ? street
    : { yard, night: { ...night, stray: next as Stray } }
}

/** Whoever has been freed out there, or helped up, and goes with one. */
export const followersIn = ({ baker, stray }: Night) =>
  [baker, stray].filter(
    (each) => each?.does === "follows" || each?.does === "ducks",
  )
