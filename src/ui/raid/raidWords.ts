import type { Locale } from "../words"
import type { AnyArm } from "./hands"

/* All that is written where one goes out, besides what the yard has: see yard/yardWords.ts. */

type RaidWords = Readonly<{
  arms: Readonly<Record<AnyArm, string>>
  bandage: string
  /** Rounds in no weapon */
  spare: (many: number) => string
  /** What one is out there for, and once somebody has it. */
  goal: string
  carries: string
  lost: string
  won: string
  binds: string
  keys: readonly (readonly [string, string])[]
}>

export const RAID_WORDS: Readonly<Record<Locale, RaidWords>> = {
  en: {
    arms: {
      ...{ pistol: "Pistol", shotgun: "Shotgun", nailer: "Nail gun" },
      mop: "Mop",
    },
    bandage: "Bandages",
    spare: (many) => `and ${many} more`,
    goal: "Somebody took the front desk's bell. Get it back.",
    carries: "You have the bell. Go home.",
    lost: "You have been checked out",
    won: "The bell is back where it belongs",
    binds: "Bandaging",
    keys: [
      ["WASD", "walk quietly"],
      ["Shift", "run"],
      ["Mouse", "look, aim and shoot"],
      ["Space / right button", "roll"],
      ["R", "reload"],
      ["Q / wheel", "other weapon"],
      ["X", "next from the backpack"],
      ["F", "bandage"],
    ],
  },
  es: {
    arms: {
      ...{ pistol: "Pistola", shotgun: "Escopeta", nailer: "Clavadora" },
      mop: "Fregona",
    },
    bandage: "Vendas",
    spare: (many) => `y ${many} más`,
    goal: "Alguien se llevó el timbre de la recepción. Recupéralo.",
    carries: "Tienes el timbre. Vuelve a casa.",
    lost: "Ha dejado usted el hotel",
    won: "El timbre vuelve a estar en su sitio",
    binds: "Vendando",
    keys: [
      ["WASD", "andar sin ruido"],
      ["Mayús", "correr"],
      ["Ratón", "mirar, apuntar y disparar"],
      ["Espacio / botón derecho", "rodar"],
      ["R", "recargar"],
      ["Q / rueda", "la otra arma"],
      ["X", "la siguiente de la mochila"],
      ["F", "vendarse"],
    ],
  },
}
