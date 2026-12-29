import type { Arena } from "./arena"
import { isSafe, isUp } from "./fighters"
import { isHarmful } from "./foes"
import { farBetween } from "./geometry"
import type { Numbers } from "./numbers"
import { stepSpits } from "./spits"
import type { Fighter, Yard } from "./state"

/** Somebody who has no heart left from now on, and lies there. */
export const laidLow = (fighter: Fighter, now: number): Fighter => {
  const { x, y, aim, way, rested, rounds, ready, fired } = fighter
  const { blue, gear, found } = fighter
  return {
    ...{ x, y, aim, way, rested, rounds, ready, fired },
    ...{ hearts: 0, hurt: now, down: { since: now, helped: 0 } },
    ...(blue && { blue }),
    ...(gear && { gear }),
    ...(found && { found }),
  }
}

/** Somebody who is hurt now. */
export const hurtNow = (fighter: Fighter, now: number): Fighter => {
  const { blue } = fighter
  if (blue && blue.left > 0)
    return { ...fighter, blue: { ...blue, left: blue.left - 1 }, hurt: now }
  const hearts = fighter.hearts - 1
  return hearts > 0 ? { ...fighter, hearts, hurt: now } : laidLow(fighter, now)
}

const isTouched = (
  { foes }: Pick<Yard, "foes">,
  fighter: Fighter,
  { foes: kinds, fighter: { hurtRadius } }: Numbers,
) =>
  Object.values(foes).some(
    (foe) =>
      isHarmful(foe) &&
      farBetween(foe, fighter) < kinds[foe.kind].radius * 0.8 + hurtRadius,
  )

/** For how many steps they have stood in acid now. */
const wadesIn = (
  puddles: Yard["puddles"],
  fighter: Fighter,
  { puddle }: Numbers,
) =>
  Object.values(puddles).some(
    (each) => farBetween(each, fighter) < puddle.radius,
  )
    ? (fighter.wades ?? 0) + 1
    : 0

/** Acid flies on, and all who are touched by it or by a guest are hurt, once at most. */
export const stepHurting = (
  arena: Arena,
  yard: Yard,
  now: number,
  numbers: Numbers,
): Yard => {
  const { spits, puddles, hurt } = stepSpits(arena, yard, now, numbers)
  const fighters: Record<string, Fighter> = {}
  for (const [id, before] of Object.entries(yard.fighters)) {
    fighters[id] = before
    if (!isUp(before)) continue
    const isSpared = isSafe(before, now, numbers)
    const waded = isSpared ? 0 : wadesIn(puddles, before, numbers)
    const burns = waded >= numbers.fighter.wadesFor
    const { wades: _, ...dry } = before
    void _
    const fighter: Fighter =
      waded > 0 && !burns ? { ...dry, wades: waded } : dry
    fighters[id] =
      !isSpared &&
      (burns || hurt.includes(id) || isTouched(yard, before, numbers))
        ? hurtNow(fighter, now)
        : fighter
  }
  return { ...yard, spits, puddles, fighters }
}
