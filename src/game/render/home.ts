import type { HomeLook } from "@/src/outside/town/render/homeLook"
import type { PartId } from "@/src/outside/town/sim/map/lakeside"
import type { StreetState } from "@/src/outside/town/sim/state"
import { signOutFront } from "@/src/render/neonSign"
import { isBarOpen } from "@/src/sim/bar"
import type { Config } from "@/src/sim/config"
import { isKitchenOpen, type WhenBought } from "@/src/sim/kitchen"
import { isPassageOpen } from "@/src/sim/passage"
import { isPowerOut } from "@/src/sim/power"
import { innWorld, WINGS } from "@/src/sim/rooms"
import type { Power } from "@/src/sim/state"
import { TOWN_CONFIG } from "@/src/game/sim/config"

type Wings = Readonly<{ wings?: StreetState["wings"] }>
const hasWing =
  (name: keyof typeof WINGS) =>
  ({ wings = {} }: Wings) =>
    wings[name]?.isOpen === true

const IS_OPEN: Readonly<
  Record<PartId, (state: WhenBought & Wings, config: Config) => boolean>
> = {
  ...{ passage: isPassageOpen, kitchen: isKitchenOpen, bar: isBarOpen },
  ...{ eastWing: hasWing("east-wing"), secondFloor: hasWing("second-floor") },
}

/** The inn looks from outside as it does inside. */
export const HOME_LOOK: HomeLook = {
  sign: () => signOutFront(innWorld),
  isFull: ({ noVacancy }) => noVacancy === true,
  isDark: ({ power = null }) => isPowerOut({ power: power as Power | null }),
  isBuilt: (part, { kitchen = null, ...state }) =>
    IS_OPEN[part]({ ...state, kitchen }, TOWN_CONFIG),
}
