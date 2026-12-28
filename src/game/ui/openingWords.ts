import type { Locale } from "@/src/shared/ui/locale"
import type { OpeningHud } from "./openingHud"

/* All that is written over the opening: see opening.ts in sim. */

type OpeningWords = Readonly<{
  /** What the key is that is held, and what the button of a gamepad. */
  hold: string
  or: string
  skip: Readonly<Record<OpeningHud["skip"], string>>
}>

export const OPENING_WORDS: Readonly<Record<Locale, OpeningWords>> = {
  en: {
    ...{ hold: "Hold", or: "or" },
    skip: {
      how: "to skip",
      waits: "Skips once your friend holds it too",
      friendAsks: "to skip, as your friend would like to",
    },
  },
  es: {
    ...{ hold: "Mantén", or: "o" },
    skip: {
      how: "para saltar esto",
      waits: "Se salta cuando tu pareja también lo pida",
      friendAsks: "para saltar esto, como quiere tu pareja",
    },
  },
}
