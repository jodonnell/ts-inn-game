import type { Point } from "@/src/shared/sim/places"
import type { Arena } from "./arena"
import { isSafe, isUp } from "./fighters"
import { meets, meetsCircle } from "./geometry"
import type { Numbers } from "./numbers"
import { flownTo } from "./shots"
import type { Puddle, Spit, Yard } from "./state"

/** How something flies that is no shot of a player. */
export const flightOf = ({ is }: Spit, { spit, bullet }: Numbers) =>
  is === "bullet" ? bullet : spit

/** How far it has come by a moment. */
const farAt = (one: Spit, now: number, numbers: Numbers) => {
  const { range, speed } = flightOf(one, numbers)
  return Math.min(range, Math.max(0, now - one.since) * speed)
}

export const spitAt = (spit: Spit, now: number, numbers: Numbers): Point =>
  flownTo(spit, farAt(spit, now, numbers))

/** How far before what stands in its way it falls down. */
const BEFORE = 300

/**
 * All acid after a step: in the air, and on the ground, where it lies for a while. A bullet
 * flies as it does, and leaves nothing. `hurt` has whom they have met.
 */
export const stepSpits = (
  arena: Arena,
  { spits, puddles, fighters }: Pick<Yard, "spits" | "puddles" | "fighters">,
  now: number,
  numbers: Numbers,
): Pick<Yard, "spits" | "puddles"> & Readonly<{ hurt: readonly string[] }> => {
  const { puddle, fighter } = numbers
  const left: Record<string, Spit> = {}
  const pools: Record<string, Puddle> = {}
  const hurt: string[] = []
  for (const id in puddles)
    if (now - puddles[id].since < puddle.lasts) pools[id] = puddles[id]
  for (const [id, spit] of Object.entries(spits)) {
    const { radius, range } = flightOf(spit, numbers)
    const wide = radius + fighter.hurtRadius
    const [far, further] = [now - 1, now].map((at) => farAt(spit, at, numbers))
    const [from, to] = [flownTo(spit, far), flownTo(spit, further)]
    const wall = meets(from, to, arena.stops ?? arena.things)
    let share = wall
    for (const [who, one] of Object.entries(fighters)) {
      if (!isUp(one) || isSafe(one, now, numbers)) continue
      const met = meetsCircle(from, to, one, wide)
      if (met === null || (wall !== null && met > wall)) continue
      hurt.push(who)
      share = share === null ? met : Math.min(share, met)
    }
    if (share === null && further < range) {
      left[id] = spit
      continue
    }
    if (spit.is) continue
    const at = far + (further - far) * (share ?? 1)
    const back = share !== null && share === wall ? BEFORE : 0
    const { x, y } = flownTo(spit, Math.max(0, at - back))
    pools[id] = { x, y, since: now }
  }
  return { spits: left, puddles: pools, hurt }
}
