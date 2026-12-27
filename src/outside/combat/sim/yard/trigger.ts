import type { FightingInput } from "./input"
import type { Numbers } from "./numbers"
import type { Fighter } from "./state"
import { without } from "./without"

/*
 * What a trigger does. In the yard one holds it. Outside each pull is one shot, and holding
 * it does nothing more. A pull that comes while a weapon isn't ready yet is kept in mind for
 * a moment, so that a quick click is never lost.
 */

/** They have pulled the trigger just now, or it is too long ago to be kept in mind. */
export const askToShoot = (
  before: Fighter,
  { fight }: FightingInput,
  now: number,
  { outside }: Numbers,
): Fighter => {
  if (!outside) return before
  if (fight?.fires) return { ...before, pulls: now + outside.wanted - 1 }
  return before.pulls !== undefined && now > before.pulls
    ? without(before, "pulls")
    : before
}

/** Nothing comes out, as it is empty and there is nothing left to load it with. */
export const clicked = (
  fighter: Fighter,
  now: number,
  every: number,
): Fighter => ({
  ...without(fighter, "pulls"),
  ...{ clicks: now, ready: now + every },
})

/** Whether they want what is in their hands to go off now. */
export const isShooting = (
  { pulls }: Pick<Fighter, "pulls">,
  { fight }: FightingInput,
  { outside }: Numbers,
): boolean => (outside ? pulls !== undefined : fight?.shoots === true)
