import type { Arena } from "../yard/arena"
import { isUp } from "../yard/fighters"
import { farBetween, meets, TURN, turned, wayOf, wayTo } from "../yard/geometry"
import type { Numbers } from "../yard/numbers"
import { hitBy, isCovered } from "../yard/shots"
import type { Yard } from "../yard/state"
import { inHand } from "./kit"
import { RAID } from "./numbers"

/** Whoever is or gets right before somebody who swings their scythe is hit, once for each swing. */
export const stepSwings = (
  arena: Arena,
  { fighters, foes, burst }: Pick<Yard, "fighters" | "foes" | "burst">,
  now: number,
  numbers: Numbers,
): Pick<Yard, "foes" | "burst"> => {
  const { reach, half, pushes, lasts } = RAID.arms.scythe
  const reaping = Object.values(fighters).flatMap((fighter) => {
    const { swings, rolls } = fighter
    const isReaping =
      swings !== undefined &&
      now - swings < lasts &&
      inHand(fighter) === "scythe" &&
      rolls === undefined &&
      isUp(fighter)
    return isReaping ? [{ ...fighter, swings }] : []
  })
  if (reaping.length === 0) return { foes, burst }
  const left = { ...foes }
  let gone = burst
  for (const fighter of reaping)
    for (const id in left) {
      const foe = left[id]
      const far = farBetween(fighter, foe)
      const { radius } = numbers.foes[foe.kind]
      if (far > reach + radius) continue
      if (foe.hit !== undefined && foe.hit >= fighter.swings) continue
      const way = wayTo(fighter, foe)
      if (far > radius && Math.abs(turned(fighter.aim, way)) > half) continue
      if (meets(fighter, foe, arena.stops ?? arena.things) !== null) continue
      if (isCovered(foe, way, numbers)) {
        // It gets under the luggage, and has them stand open to one side.
        const side = turned(way + TURN / 2, foe.way) < 0 ? -1 : 1
        const turnedBy = wayOf(way + TURN / 2 + (side * TURN) / 4)
        left[id] = {
          ...{ ...foe, does: "rests", since: now, way: turnedBy },
          ...{ ready: now + numbers.foes.hider.rests, hit: now },
        }
        continue
      }
      const hit = hitBy(foe, way, now, numbers, pushes)
      if (!hit) {
        delete left[id]
        gone += 1
        continue
      }
      // It gets them out of what they were about to do.
      const isShaken = foe.kind !== "last" && foe.does === "warns"
      left[id] = isShaken ? { ...hit, does: "rests", since: now } : hit
    }
  return { foes: left, burst: gone }
}
