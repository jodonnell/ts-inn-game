import type { Locale } from "@/src/shared/ui/locale"
import type { AnyArm } from "./hands"

/* All that is written where one goes out, besides what the yard has: see yard/yardWords.ts. */

type RaidWords = Readonly<{
  arms: Readonly<Record<AnyArm, string>>
  bandage: string
  /** Rounds in no weapon */
  spare: (many: number) => string
  binds: string
}>

export const RAID_WORDS: Readonly<Record<Locale, RaidWords>> = {
  en: {
    arms: {
      ...{ pistol: "Pistol", shotgun: "Shotgun", nailer: "Nail gun" },
      mop: "Mop",
    },
    bandage: "Bandages",
    spare: (many) => `and ${many} more`,
    binds: "Bandaging",
  },
  es: {
    arms: {
      ...{ pistol: "Pistola", shotgun: "Escopeta", nailer: "Clavadora" },
      mop: "Fregona",
    },
    bandage: "Vendas",
    spare: (many) => `y ${many} más`,
    binds: "Vendando",
  },
}
