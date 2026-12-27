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

const { baker: OWN } = NIGHT

const without = ({ goes: _, ...rest }: Freed): Freed => {
  void _
  return rest
}

const begin = (baker: Freed, does: Freed["does"], now: number): Freed =>
  baker.does === does ? without(baker) : { ...without(baker), does, since: now }

/** Whoever is nearest of those who are up. */
const nearestTo = (from: Point, fighters: readonly Fighter[]) =>
  fighters.reduce<Fighter | null>(
    (best, each) =>
      !best || farBetween(from, each) < farBetween(from, best) ? each : best,
    null,
  )

const walk = (arena: Arena, baker: Freed, to: Point, speed: number): Freed => {
  const way = wayRound(arena, baker, to, OWN.radius)
  const far = Math.min(speed, Math.round(farBetween(baker, to)))
  return {
    ...{ ...baker, way, goes: true },
    ...slide(arena, baker, along(way, far), OWN.radius),
  }
}

/** Whether somebody touches them now, or acid does. */
const isHurt = (
  baker: Freed,
  { foes, spits }: Pick<Yard, "foes" | "spits">,
  now: number,
  numbers: Numbers,
) => {
  const { hurtRadius } = numbers.fighter
  // Who ducks is only in the way of who runs.
  const isLow = baker.does === "ducks"
  return (
    Object.values(foes).some(
      (foe) =>
        (isLow ? foe.does === "runs" : isHarmful(foe)) &&
        farBetween(foe, baker) <
          numbers.foes[foe.kind].radius * 0.8 + hurtRadius,
    ) ||
    (!isLow &&
      Object.values(spits).some((spit) => {
        const [from, to] = [now - 1, now].map((at) => spitAt(spit, at, numbers))
        const wide = flightOf(spit, numbers).radius + hurtRadius
        return meetsCircle(from, to, baker, wide) !== null
      }))
  )
}

/** Whether somebody holds E beside them, to free them. */
export const canFree = (
  baker: Freed | undefined,
  fighter: Fighter | undefined,
): boolean =>
  baker?.does === "waits" &&
  fighter !== undefined &&
  isUp(fighter) &&
  farBetween(baker, fighter) <= OWN.reach

/** The baker after a step. `holds` are those who hold E, and do nothing else. */
export const stepBaker = (
  baker: Freed,
  home: Point,
  arena: Arena,
  yard: Pick<Yard, "foes" | "spits" | "fighters">,
  holds: readonly string[],
  now: number,
  numbers: Numbers,
): Freed => {
  if (baker.does === "hides") return baker
  if (baker.does === "flees") {
    if (farBetween(baker, home) < 400) return begin(baker, "hides", now)
    return walk(arena, baker, home, OWN.flees)
  }
  if (baker.does === "waits") {
    const isHelped = holds.some((id) => canFree(baker, yard.fighters[id]))
    const helped = isHelped ? baker.helped + 1 : 0
    if (helped >= OWN.helped) return { ...begin(baker, "follows", now), helped }
    return helped === baker.helped ? baker : { ...baker, helped }
  }
  const isSpared = baker.hurt !== undefined && now - baker.hurt < OWN.spared
  if (!isSpared && isHurt(baker, yard, now, numbers))
    return baker.hurt === undefined
      ? { ...without(baker), hurt: now }
      : begin(baker, "flees", now)
  const goal = nearestTo(baker, Object.values(yard.fighters).filter(isUp))
  if (!goal) return begin(baker, "ducks", now)
  const isDangerous = Object.values(yard.foes).some(
    (foe) => !isUnaware(foe) && farBetween(foe, baker) < OWN.ducks,
  )
  const far = farBetween(baker, goal)
  if (isDangerous && far < OWN.left) return begin(baker, "ducks", now)
  const follows = begin(baker, "follows", now)
  return far > OWN.near ? walk(arena, follows, goal, OWN.speed) : follows
}
