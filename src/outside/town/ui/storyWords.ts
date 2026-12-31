import type { StoryThing } from "@/src/outside/town/sim/storyThings"
import type { Locale } from "@/src/shared/ui/locale"

/*
 * The words of the stories at the inn: what is said, and what the things are called that they are
 * about. It goes into the words of the town: see townWords.ts.
 */

export type StoryWords = Readonly<{
  loot: Readonly<Record<StoryThing, string>>
  uses: Readonly<Record<StoryThing, string>>
}>

export const STORY_WORDS: Readonly<Record<Locale, StoryWords>> = {
  en: {
    loot: {
      ...{ panSign: "Painted sign", kettle: "Copper kettle" },
      ...{ jamPan: "Jam pan", starter: "Sourdough in a jar" },
      ...{ butter: "Pound of butter", breadTin: "Bread tin" },
    },
    uses: {
      panSign: "it says PANS MENDED. TUESDAYS.",
      kettle: "with a hole in it that one could read through",
      jamPan: "for Mrs. Tack, who has paid for it",
      starter: "it moves a little. It's called Gerald",
      butter: "real butter. It says so twice",
      breadTin: "a plaited loaf, for Olive. Still warm",
    },
  },
  es: {
    loot: {
      ...{ panSign: "Letrero pintado", kettle: "Tetera de cobre" },
      ...{ jamPan: "Olla para mermelada", starter: "Masa madre en un tarro" },
      ...{ butter: "Medio kilo de mantequilla", breadTin: "Lata de pan" },
    },
    uses: {
      panSign: "dice ARREGLO SARTENES. LOS MARTES.",
      kettle: "con un agujero por el que se podría leer",
      jamPan: "para la señora Tachuela, que ya la pagó",
      starter: "se mueve un poco. Se llama Gerardo",
      butter: "de verdad. Lo pone dos veces",
      breadTin: "una trenza para Oliva. Aún tibia",
    },
  },
}
