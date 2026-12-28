import type { AtBreakfast, Breakfast } from "@/src/game/sim/breakfast"
import type { SmallThing } from "@/src/game/sim/favors"
import type { Locale } from "@/src/shared/ui/locale"

/*
 * All that is said and shown of a day at the inn in a game with a town. What has to do with the
 * street is in townWords.ts.
 */

type How = NonNullable<Breakfast["set"]>["how"]

export type HomeWords = Readonly<{
  breakfast: Readonly<{
    does: Readonly<
      Record<Exclude<AtBreakfast, "setOut" | "addRest">, string> & {
        /** So many portions of food, which may be a proper breakfast at once. */
        setOut: (portions: number, isProper: boolean) => string
        addRest: (portions: number) => string
        /** With less left than one for each. */
        fetchLast: string
      }
    >
    carries: Readonly<{ box: string; rest: string }>
    /** On the slip */
    isDue: string
    isToClear: string
    /** How many portions there are of both, and for how many heads. */
    left: (
      left: Readonly<{ food: number; water: number; heads: number }>,
    ) => string
    /** What guests say at it, or as there was none. */
    says: Readonly<Record<How, readonly string[]>>
  }>
  /** What guests ask for. */
  favor: Readonly<{
    things: Readonly<Record<SmallThing, string>>
    asks: Readonly<Record<SmallThing, readonly string[]>>
    /** By them for as long as they wait for it. */
    waits: (thing: string) => string
    over: Readonly<Record<"got" | "never", readonly string[]>>
    onSlip: (room: string, thing: string) => string
    until: (when: Readonly<{ hour: number; isTomorrow: boolean }>) => string
    isHere: string
    give: (thing: string) => string
  }>
  /** On the slip: what lies where, by a guest who paid with that. */
  tip: (thing: string, place: string) => string
}>

export const HOME_WORDS: Readonly<Record<Locale, HomeWords>> = {
  en: {
    breakfast: {
      does: {
        fetch: "Take food for breakfast",
        fetchLast: "Take what food is left for breakfast",
        putBack: "Put it back",
        setOut: (portions, isProper) =>
          `Set out ${portions}: a ${isProper ? "proper" : "thin"} breakfast`,
        addRest: (portions) => `Set out ${portions} more: a proper breakfast`,
        clear: "Clear the table",
      },
      carries: {
        box: "You carry breakfast. It goes on the table in the lobby",
        rest: "The rest is still in your hands. Walk off, and it keeps for tomorrow",
      },
      isDue: "Breakfast isn't out yet. At 9:30 they help themselves.",
      isToClear: "The dishes are still on the table in the lobby.",
      left: ({ food, water, heads }) =>
        `${heads} to feed. Portions left: ${food} of food, ${water} of water.`,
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
    tip: (thing, place) => `${thing} ${place}. A guest paid with that.`,
    favor: {
      things: {
        ...{ comb: "a comb", soap: "a bar of soap", book: "a book" },
        ...{ blanket: "a blanket", wine: "a bottle of wine" },
      },
      asks: {
        comb: [
          "You don't have a comb, do you? I've given up on the fork.",
          "If you see a comb out there. Any comb. Most of the teeth will do.",
        ],
        soap: [
          "Is there soap anywhere? I only ask because of me.",
          "Soap would be nice. For everybody, really.",
        ],
        book: [
          "Do you have a book? I've read the fire instructions twice.",
          "Anything to read? I don't mind if the end is missing.",
        ],
        blanket: [
          "Could I have another blanket? The curtain only goes so far.",
          "One more blanket, if there is one. I slept in my coat again.",
        ],
        wine: [
          "It's my birthday, or near enough. Is there any wine?",
          "A bottle of wine, if you come by one. I won't ask where.",
        ],
      },
      waits: (thing) => `Would like ${thing}`,
      over: {
        got: [
          "You found one! I'd stopped expecting things.",
          "Oh. That's the nicest thing anybody has done all month.",
        ],
        never: [
          "Never mind. I'd nearly forgotten I asked.",
          "Doesn't matter. I managed without.",
        ],
      },
      onSlip: (room, thing) => `Room ${room} would like ${thing}.`,
      until: ({ hour, isTomorrow }) =>
        `There is time until ${hour}:00${isTomorrow ? " tomorrow" : ""}.`,
      isHere: "There is one here.",
      give: (thing) => `Give them ${thing}`,
    },
  },
  es: {
    breakfast: {
      does: {
        fetch: "Coger una caja de comida para el desayuno",
        fetchLast: "Coger la comida que queda para el desayuno",
        putBack: "Devolverla",
        setOut: (portions, isProper) =>
          `Servir ${portions}: un desayuno ${isProper ? "en condiciones" : "escaso"}`,
        addRest: (portions) =>
          `Servir ${portions} más: un desayuno en condiciones`,
        clear: "Recoger la mesa",
      },
      carries: {
        box: "Llevas el desayuno. Va en la mesa del vestíbulo",
        rest: "Te queda el resto en las manos. Si te vas, se guarda para mañana",
      },
      isDue: "El desayuno aún no está servido. A las 9:30 se sirven solos.",
      isToClear: "Los platos siguen en la mesa del vestíbulo.",
      left: ({ food, water, heads }) =>
        `${heads} bocas. Raciones: ${food} de comida, ${water} de agua.`,
      says: {
        thin: [
          "¿Esto es el desayuno o una foto?",
          "Yo me he comido la galleta. Le dejo la otra.",
          "Muy ligero. Se ve el plato.",
        ],
        proper: [
          "Alubias y pan. Casi lloro.",
          "¿Hay más? ¡Hay más!",
          "La mejor lata de la semana.",
        ],
        alone: [
          "No se levante. Ya encontramos la despensa.",
          "He abierto las alubias yo. Con una llave.",
          "¿Autoservicio? Vale. He cogido dos.",
        ],
      },
    },
    tip: (thing, place) => `${thing} ${place}. Un huésped pagó con eso.`,
    favor: {
      things: {
        ...{
          comb: "un peine",
          soap: "una pastilla de jabón",
          book: "un libro",
        },
        ...{ blanket: "una manta", wine: "una botella de vino" },
      },
      asks: {
        comb: [
          "¿No tendrá un peine? Con el tenedor ya no puedo más.",
          "Si ve un peine por ahí. El que sea. Con casi todas las púas me vale.",
        ],
        soap: [
          "¿Hay jabón en algún sitio? Lo pregunto solo por mí.",
          "Un poco de jabón estaría bien. Para todos, la verdad.",
        ],
        book: [
          "¿Tiene un libro? Ya he leído dos veces qué hacer en caso de incendio.",
          "¿Algo para leer? No me importa si le falta el final.",
        ],
        blanket: [
          "¿Me da otra manta? La cortina no da para más.",
          "Otra manta, si la hay. He vuelto a dormir con el abrigo.",
        ],
        wine: [
          "Es mi cumpleaños, más o menos. ¿Hay vino?",
          "Una botella de vino, si se cruza con una. No preguntaré dónde.",
        ],
      },
      waits: (thing) => `Querría ${thing}`,
      over: {
        got: [
          "¡Lo ha conseguido! Ya no contaba con nada.",
          "Vaya. Es lo más amable que han hecho por mí en todo el mes.",
        ],
        never: [
          "Déjelo. Casi había olvidado que lo pedí.",
          "No importa. Me he apañado sin eso.",
        ],
      },
      onSlip: (room, thing) => `La habitación ${room} querría ${thing}.`,
      until: ({ hour, isTomorrow }) =>
        `Hay tiempo hasta las ${hour}:00${isTomorrow ? " de mañana" : ""}.`,
      isHere: "Aquí hay.",
      give: (thing) => `Darle ${thing}`,
    },
  },
}
