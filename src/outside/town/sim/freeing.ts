import { isUnaware } from "@/src/outside/combat/sim/raid/moods"
import type { Point } from "@/src/shared/sim/places"
import type { Arena } from "@/src/outside/combat/sim/yard/arena"
import { isUp } from "@/src/outside/combat/sim/yard/fighters"
import { isHarmful } from "@/src/outside/combat/sim/yard/foes"
import {
  along,
  farBetween,
  meetsCircle,
  slide,
} from "@/src/outside/combat/sim/yard/geometry"
import type { Numbers } from "@/src/outside/combat/sim/yard/numbers"
import { wayRound } from "@/src/outside/combat/sim/yard/paths"
import { flightOf, spitAt } from "@/src/outside/combat/sim/yard/spits"
import type { Fighter, Yard } from "@/src/outside/combat/sim/yard/state"
import { NIGHT } from "./numbers"
import type { Freed } from "./state"

/*
 * Whoever is brought home. They wait to be freed, follow whoever is nearest, and duck in a
 * fight. They can't die: after a scare, the next has them run back to where they were, to wait
 * there for another night.
 */

const { freed: OWN } = NIGHT

const without = ({ goes: _, ...rest }: Freed): Freed => {
  void _
  return rest
}

const begin = (freed: Freed, does: Freed["does"], now: number): Freed =>
  freed.does === does ? without(freed) : { ...without(freed), does, since: now }

/** Whoever is nearest of those who are up. */
const nearestTo = (from: Point, fighters: readonly Fighter[]) =>
  fighters.reduce<Fighter | null>(
    (best, each) =>
      !best || farBetween(from, each) < farBetween(from, best) ? each : best,
    null,
  )

const walk = (arena: Arena, freed: Freed, to: Point, speed: number): Freed => {
  const way = wayRound(arena, freed, to, OWN.radius)
  const far = Math.min(speed, Math.round(farBetween(freed, to)))
  return {
    ...{ ...freed, way, goes: true },
    ...slide(arena, freed, along(way, far), OWN.radius),
  }
}

/** Whether somebody touches them now, or acid does. */
const isHurt = (
  freed: Freed,
  { foes, spits }: Pick<Yard, "foes" | "spits">,
  now: number,
  numbers: Numbers,
) => {
  const { hurtRadius } = numbers.fighter
  // Who ducks is only in the way of who runs.
  const isLow = freed.does === "ducks"
  return (
    Object.values(foes).some(
      (foe) =>
        (isLow ? foe.does === "runs" : isHarmful(foe)) &&
        farBetween(foe, freed) <
          numbers.foes[foe.kind].radius * 0.8 + hurtRadius,
    ) ||
    (!isLow &&
      Object.values(spits).some((spit) => {
        const [from, to] = [now - 1, now].map((at) => spitAt(spit, at, numbers))
        const wide = flightOf(spit, numbers).radius + hurtRadius
        return meetsCircle(from, to, freed, wide) !== null
      }))
  )
}

/** Whether somebody holds E beside them, to free them. */
export const canFree = (
  freed: Freed | undefined,
  fighter: Fighter | undefined,
): boolean =>
  freed?.does === "waits" &&
  fighter !== undefined &&
  isUp(fighter) &&
  farBetween(freed, fighter) <= OWN.reach

type Rest = readonly [
  /** Where they were shut in, or sat down. */
  home: Point,
  arena: Arena,
  yard: Pick<Yard, "foes" | "spits" | "fighters">,
  holds: readonly string[],
  now: number,
  numbers: Numbers,
]

const stepOne = (
  freed: Freed,
  ...[home, arena, yard, holds, now, numbers]: Rest
): Freed => {
  if (freed.does === "hides") return freed
  if (freed.does === "flees") {
    if (farBetween(freed, home) < 400) return begin(freed, "hides", now)
    return walk(arena, freed, home, OWN.flees)
  }
  if (freed.does === "waits") {
    const isHelped = holds.some((id) => canFree(freed, yard.fighters[id]))
    const helped = isHelped ? freed.helped + 1 : 0
    if (helped >= OWN.helped) return { ...begin(freed, "follows", now), helped }
    return helped === freed.helped ? freed : { ...freed, helped }
  }
  const isSpared = freed.hurt !== undefined && now - freed.hurt < OWN.spared
  if (!isSpared && isHurt(freed, yard, now, numbers))
    return freed.hurt === undefined
      ? { ...without(freed), hurt: now }
      : begin(freed, "flees", now)
  const goal = nearestTo(freed, Object.values(yard.fighters).filter(isUp))
  if (!goal) return begin(freed, "ducks", now)
  const isDangerous = Object.values(yard.foes).some(
    (foe) => !isUnaware(foe) && farBetween(foe, freed) < OWN.ducks,
  )
  const far = farBetween(freed, goal)
  if (isDangerous && far < OWN.left) return begin(freed, "ducks", now)
  const follows = begin(freed, "follows", now)
  return far > OWN.near ? walk(arena, follows, goal, OWN.speed) : follows
}

/** Them after a step. `holds` are those who hold E, and do nothing else. */
export const stepFreed = <T extends Freed>(freed: T, ...how: Rest): T =>
  // They are who they were, with whatever has changed.
  stepOne(freed, ...how) as T
