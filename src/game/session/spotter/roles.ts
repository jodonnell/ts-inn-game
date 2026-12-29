import type { StreetControls } from "@/src/outside/town/session/streetControls"
import type { InputSource } from "@/src/shared/session/devices"
import type { Pilot } from "./pilot"

/** What a player does with the same keys: on foot, or with the drone while they fly it. */
export const createRoles = (
  walks: Pick<StreetControls, "update" | "takeInput" | "release">,
  pilot: Pilot,
  isFlying: () => boolean,
): InputSource => {
  let flew = false
  return {
    update: walks.update,
    takeInput(told) {
      const flies = isFlying()
      // What was held for the one has nothing to do with the other.
      if (flies !== flew) pilot.release()
      flew = flies
      return flies ? pilot.takeInput(told) : walks.takeInput(told)
    },
    release() {
      walks.release()
      pilot.release()
    },
  }
}
