import type { Held } from "@/src/outside/combat/sim/raid/kit"
import scythe from "./arms/scythe.svg"
import nailer from "./arms/nailer.svg"
import pistol from "./arms/pistol.svg"
import shotgun from "./arms/shotgun.svg"

/** What each thing to fight with looks like, twice as wide as high. */
export const ARM_PICTURES: Readonly<Record<Held, string>> = {
  ...{ pistol, scythe, shotgun, nailer },
}
