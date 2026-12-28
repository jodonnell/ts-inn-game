import type { AtBreakfast, Breakfast } from "@/src/game/sim/breakfast"
import type { Locale } from "@/src/shared/ui/locale"

/*
 * All that is said and shown of a day at the inn in a game with a town. What has to do with the
 * street is in townWords.ts.
 */

type How = NonNullable<Breakfast["set"]>["how"]

export type HomeWords = Readonly<{
  breakfast: Readonly<{
    does: Readonly<Record<AtBreakfast, string>>
    carries: Readonly<{ box: string; rest: string }>
    /** On the slip */
    isDue: string
    isToClear: string
    hasHalf: string
    /** What guests say at it, or as there was none. */
    says: Readonly<Record<How, readonly string[]>>
  }>
}>

export const HOME_WORDS: Readonly<Record<Locale, HomeWords>> = {
  en: {
    breakfast: {
      does: {
        fetch: "Take a box of food for breakfast",
        putBack: "Put the box back",
        setOut: "Set out half the box: a thin breakfast",
        addRest: "Set out the other half too: a proper breakfast",
        clear: "Clear the table",
      },
      carries: {
        box: "You carry breakfast. It goes on the table in the lobby",
        rest: "Half the box is left in your hands. Walk off, and it keeps for tomorrow",
      },
      isDue: "Breakfast isn't out yet. At 9:30 they help themselves.",
      isToClear: "The dishes are still on the table in the lobby.",
      hasHalf: "Half a box of food is open.",
      says: {
        thin: [
          "Is this breakfast, or a picture of it?",
          "I had the cracker. You can have the other one.",
          "Very light. I can see the plate.",
        ],
        proper: [
          "Beans, and bread. I could cry.",
          "Is there more? There is more!",
          "Best tin I've had all week.",
        ],
        alone: [
          "Don't get up. We found the larder.",
          "I had to open the beans myself. With a key.",
          "Self-service, is it? Fine. I took two.",
        ],
      },
    },
  },
  es: {
    breakfast: {
      does: {
        fetch: "Coger una caja de comida para el desayuno",
        putBack: "Devolver la caja",
        setOut: "Servir media caja: un desayuno escaso",
        addRest: "Servir la otra mitad: un desayuno en condiciones",
        clear: "Recoger la mesa",
      },
      carries: {
        box: "Llevas el desayuno. Va en la mesa del vestíbulo",
        rest: "Te queda media caja en las manos. Si te vas, se guarda para mañana",
      },
      isDue: "El desayuno aún no está servido. A las 9:30 se sirven solos.",
      isToClear: "Los platos siguen en la mesa del vestíbulo.",
      hasHalf: "Hay media caja de comida abierta.",
      says: {
        thin: [
          "¿Esto es el desayuno o una foto?",
          "Yo me he comido la galleta. Te dejo la otra.",
          "Muy ligero. Se ve el plato.",
        ],
        proper: [
          "Alubias y pan. Casi lloro.",
          "¿Hay más? ¡Hay más!",
          "La mejor lata de la semana.",
        ],
        alone: [
          "No te levantes. Ya encontramos la despensa.",
          "He abierto las alubias yo. Con una llave.",
          "¿Autoservicio? Vale. He cogido dos.",
        ],
      },
    },
  },
}
