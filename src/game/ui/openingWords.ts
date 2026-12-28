import type { Locale } from "@/src/shared/ui/locale"
import type { OpeningThing } from "../sim/state"
import type { OpeningHud } from "./openingHud"

/* All that is written over the opening: see opening.ts in sim. */

export type OpeningWords = Readonly<{
  /** What the key is that is held, and what the button of a gamepad. */
  hold: string
  or: string
  skip: Readonly<Record<NonNullable<OpeningHud["skip"]>, string>>
  take: Readonly<Record<OpeningThing, string>>
  pour: string
  sign: string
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
    ...{ pour: "Pour in the fuel", sign: "Switch on the sign" },
    astray: {
      things: "That's the generator, coughing out behind the supply closet.",
      here: "A siphon, a pistol, a can. I'll need all three.",
      street: "There's fuel in the cars out front.",
      generator: "The fuel goes in the generator, behind the supply closet.",
      sign: "The sign out front is still off. Its switch is in my room.",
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
    ...{ pour: "Echar el gasóleo", sign: "Encender el letrero" },
    astray: {
      things: "Es el generador, que tose detrás del cuarto de suministros.",
      here: "Un sifón, una pistola, un bidón. Me harán falta los tres.",
      street: "Los coches de ahí fuera tienen gasóleo.",
      generator:
        "El gasóleo va en el generador, detrás del cuarto de suministros.",
      sign: "El letrero de fuera sigue apagado. El interruptor está en mi cuarto.",
    },
  },
}
