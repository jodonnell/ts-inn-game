import type { HomeLook } from "@/src/outside/town/render/homeLook"
import type { PartId } from "@/src/outside/town/sim/map/lakeside"
import { signOutFront } from "@/src/render/neonSign"
import { isBarOpen } from "@/src/sim/bar"
import type { Config } from "@/src/sim/config"
import { isKitchenOpen, type WhenBought } from "@/src/sim/kitchen"
import { isPassageOpen } from "@/src/sim/passage"
import { innWorld } from "@/src/sim/rooms"
import { TOWN_CONFIG } from "@/src/game/sim/config"

const IS_OPEN: Readonly<
  Record<PartId, (state: WhenBought, config: Config) => boolean>
> = { passage: isPassageOpen, kitchen: isKitchenOpen, bar: isBarOpen }

/** The inn looks from outside as it does inside. */
export const HOME_LOOK: HomeLook = {
  sign: () => signOutFront(innWorld),
  isFull: ({ noVacancy }) => noVacancy === true,
  isBuilt: (part, { kitchen = null, ...state }) =>
    IS_OPEN[part]({ ...state, kitchen }, TOWN_CONFIG),
}
