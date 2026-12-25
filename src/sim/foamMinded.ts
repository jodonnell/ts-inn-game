import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { isInFoam } from "./foam"
import { isBusy, isLooking } from "./minding"
import { shared } from "./shared"
import { withoutSaid } from "./speech"
import type { GameState, Guest } from "./state"
import type { World } from "./world"

/* A guest who walks into foam minds it, once a stay. */

/** What they say of it. */
export const IN_FOAM = [
  "cannotSeeMyShoes",
  "trodOnSomething",
  "whoseBathIsThis",
] as const satisfies readonly LineId[]

/** The guests at the end of a step, some of them having walked into foam in it. */
export const stepFoamMinded = (
  world: World,
  around: Pick<GameState, "step" | "players" | "guests" | "foam">,
  config: Config,
): GameState["guests"] => {
  const { step, guests } = around
  return shared(
    guests,
    guests.map((guest): Guest => {
      if (guest.inFoam) return withoutSaid(guest, IN_FOAM, step, config)
      if (!around.foam || !isInFoam(world, around, guest.place)) return guest
      if (!isLooking(world, around, guest)) return guest
      // As good as by chance
      const says = { line: IN_FOAM[step % IN_FOAM.length], since: step }
      return {
        ...{ ...guest, inFoam: true as const },
        ...(!isBusy(around, guest, config) && { says }),
      }
    }),
  )
}
