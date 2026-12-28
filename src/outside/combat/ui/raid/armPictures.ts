import type { Held } from "@/src/outside/combat/sim/raid/kit"
import knife from "./arms/knife.svg"
import knife1 from "./arms/knife1.svg"
import nailer from "./arms/nailer.svg"
import nailer1 from "./arms/nailer1.svg"
import nailer2 from "./arms/nailer2.svg"
import nailer3 from "./arms/nailer3.svg"
import pistol from "./arms/pistol.svg"
import pistol1 from "./arms/pistol1.svg"
import pistol2 from "./arms/pistol2.svg"
import pistol3 from "./arms/pistol3.svg"
import shotgun from "./arms/shotgun.svg"
import shotgun1 from "./arms/shotgun1.svg"
import shotgun2 from "./arms/shotgun2.svg"
import shotgun3 from "./arms/shotgun3.svg"

/** What each thing to fight with looks like, twice as wide as high, plain and after each step. */
export const ARM_PICTURES = {
  ...{ pistol, pistol1, pistol2, pistol3 },
  ...{ knife, knife1 },
  ...{ shotgun, shotgun1, shotgun2, shotgun3 },
  ...{ nailer, nailer1, nailer2, nailer3 },
} as const

/** What one of them looks like that was bettered by so many steps. */
export const armPicture = (held: Held, steps = 0): string => {
  const name = `${held}${steps}`
  return name in ARM_PICTURES
    ? ARM_PICTURES[name as keyof typeof ARM_PICTURES]
    : ARM_PICTURES[held]
}
