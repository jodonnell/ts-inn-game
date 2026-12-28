import type { CleanerId, Config } from "./config"
import type { CHEF, LYLE } from "./hiring"
import type { SALLY } from "./housework"
import type { Guest } from "./state"
import type { Place } from "./world"

/*
 * Those who work at the inn and live there, rather than being hired for it by the day: they are in
 * `residentStaff` of the config. Nobody pays them, and the shop doesn't have them. The inn doesn't
 * know what they live on, or what they do besides. It is told for each step who of them works, and from
 * where they begin. Who isn't among these does no work, and stops where they are.
 */

/** All who can work at the inn. */
export type StaffId = typeof SALLY | typeof LYLE | typeof CHEF | CleanerId

/** One of them who works, or has just stopped. */
export type AtInn = Readonly<{
  /** Where they are on their feet as they begin. */
  place: Place
  through?: Guest["through"]
  /** Until when by the clock they do. After that they only finish what they are on. */
  until: number
  /** Somebody talks to them, for whom they stand still. */
  waits?: true
}>

/** Who of them works. It is given for a step, and never kept. */
export type LivingIn = Readonly<{
  atInn?: Readonly<Partial<Record<string, AtInn>>>
}>

export const isLivingIn = ({ residentStaff }: Config, who: StaffId): boolean =>
  residentStaff.includes(who)

/** Where they begin, on foot. */
export const beginsAt = ({ place, through }: AtInn) => ({
  place,
  ...(through && { through }),
})
