import type { Kit } from "@/src/outside/combat/sim/raid/kit"
import type { Fighter } from "@/src/outside/combat/sim/yard/state"

export const NO_KIT: Kit = {
  ...{ arms: [], bandages: 0 },
  ...{ cartridges: 0, shells: 0, nails: 0 },
}

/** Somebody who has just this, to try out what they do with it. */
export const withKit = (fighter: Fighter, kit: Kit): Fighter => {
  const second = kit.arms.at(0)?.kind
  return { ...fighter, found: { kit, ...(second && { second }) } }
}
