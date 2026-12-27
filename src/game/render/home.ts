import type { HomeLook } from "@/src/outside/town/render/homeLook"
import { signOutFront } from "@/src/render/neonSign"
import { innWorld } from "@/src/sim/rooms"

/** The inn looks from outside as it does inside. */
export const HOME_LOOK: HomeLook = {
  sign: () => signOutFront(innWorld),
  isFull: ({ noVacancy }) => noVacancy === true,
}
