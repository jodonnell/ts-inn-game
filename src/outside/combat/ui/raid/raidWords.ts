import type { Locale } from "@/src/shared/ui/locale"
import type { Held } from "@/src/outside/combat/sim/raid/kit"

/* All that is written where one goes out, besides what the yard has: see yard/yardWords.ts. */

type RaidWords = Readonly<{
  arms: Readonly<Record<Held, string>>
  /** What the bar at the bottom of the screen is */
  hands: string
  /** Rounds in no weapon */
  spare: (many: number) => string
  binds: string
}>

export const RAID_WORDS: Readonly<Record<Locale, RaidWords>> = {
  en: {
    arms: {
      ...{ pistol: "Pistol", shotgun: "Shotgun", nailer: "Nail gun" },
      scythe: "Scythe",
    },
    hands: "Weapons",
    spare: (many) => `and ${many} more`,
    binds: "Bandaging",
  },
  es: {
    arms: {
      ...{ pistol: "Pistola", shotgun: "Escopeta", nailer: "Clavadora" },
      scythe: "Guadaña",
    },
    hands: "Armas",
    spare: (many) => `y ${many} más`,
    binds: "Vendando",
  },
}
