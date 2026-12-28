import type { Locale } from "@/src/shared/ui/locale"
import type { OpeningThing } from "../sim/state"
import type { OpeningHud } from "./openingHud"

/* All that is written over the opening: see opening.ts in sim. */

type OpeningWords = Readonly<{
  /** What the key is that is held, and what the button of a gamepad. */
  hold: string
  or: string
  skip: Readonly<Record<OpeningHud["skip"], string>>
  take: Readonly<Record<OpeningThing, string>>
  /** What somebody thinks who has been astray for a while. */
  astray: Readonly<Record<NonNullable<OpeningHud["astray"]>, string>>
}>

export const OPENING_WORDS: Readonly<Record<Locale, OpeningWords>> = {
  en: {
    ...{ hold: "Hold", or: "or" },
    skip: {
      how: "to skip",
      waits: "Skips once your friend holds it too",
      friendAsks: "to skip, as your friend would like to",
    },
    take: {
      siphon: "Take the siphon",
      pistol: "Take the pistol",
      can: "Take the empty can",
    },
    astray: {
      things: "That's the generator, coughing out behind the supply closet.",
      street: "There's fuel in the cars out front.",
    },
  },
  es: {
    ...{ hold: "Mantén", or: "o" },
    skip: {
      how: "para saltar esto",
      waits: "Se salta cuando tu pareja también lo pida",
      friendAsks: "para saltar esto, como quiere tu pareja",
    },
    take: {
      siphon: "Coger el sifón",
      pistol: "Coger la pistola",
      can: "Coger el bidón vacío",
    },
    astray: {
      things: "Es el generador, que tose detrás del cuarto de suministros.",
      street: "Los coches de ahí fuera tienen gasóleo.",
    },
  },
}
