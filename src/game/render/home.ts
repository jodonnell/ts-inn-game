import type { HomeLook } from "@/src/outside/town/render/homeLook"
import type { PartId } from "@/src/outside/town/sim/map/lakeside"
import type { StreetState } from "@/src/outside/town/sim/state"
import { signOutFront } from "@/src/render/neonSign"
import { isBarOpen } from "@/src/sim/bar"
import type { Config } from "@/src/sim/config"
import { canEnterKitchen, type WhenBought } from "@/src/sim/kitchen"
import { isPassageOpen } from "@/src/sim/passage"
import { isPowerOut } from "@/src/sim/power"
import { innWorld, WINGS } from "@/src/sim/rooms"
import { FEVER } from "@/src/game/sim/events/numbers"
import { levelOf } from "@/src/game/sim/barrel"
import type { WholeState } from "@/src/game/sim/state"
import { TOWN_CONFIG } from "@/src/game/sim/config"

type Wings = Pick<StreetState, "wings" | "projects">
const hasWing =
  (name: keyof typeof WINGS) =>
  ({ wings = {} }: Wings) =>
    wings[name]?.isOpen === true

const hasEastWing = hasWing("east-wing")

const IS_OPEN: Readonly<
  Record<PartId, (state: WhenBought & Wings, config: Config) => boolean>
> = {
  ...{ passage: isPassageOpen, kitchen: canEnterKitchen, bar: isBarOpen },
  // One that is won back has always stood there, but nobody could get in.
  eastWing: (state) => state.projects !== undefined || hasEastWing(state),
  secondFloor: hasWing("second-floor"),
}

/** The inn looks from outside as it does inside. */
export const HOME_LOOK: HomeLook = {
  sign: () => signOutFront(innWorld),
  isFull: ({ noVacancy }) => noVacancy === true,
  isDark: ({ power = null }) => isPowerOut({ power }),
  fetches({ step, ...state }, alpha) {
    const { town }: Pick<WholeState, "town"> = state as WholeState
    const { does, goneAt } = town?.events?.fever ?? {}
    if (does !== "leaves") return null
    const gone = goneAt === undefined ? 0 : step - goneAt + alpha
    return Math.min(1, gone / FEVER.drives)
  },
  barrel: (state) => levelOf(state as WholeState),
  isBuilt: (part, { kitchen = null, ...state }) =>
    IS_OPEN[part]({ ...state, kitchen }, TOWN_CONFIG),
  isLit: (part, { projects = {}, wings }) =>
    part !== "eastWing" ||
    (hasEastWing({ wings }) && !Object.hasOwn(projects, "east-wing")),
}
