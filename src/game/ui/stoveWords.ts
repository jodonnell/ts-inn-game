import type { Dish } from "@/src/sim/dinner"
import type { Locale } from "@/src/shared/ui/locale"

/* What is written on the panel at the stove, and what is said of dinner. */

export type StoveWords = Readonly<{
  title: string
  dishes: Readonly<Record<Dish, Readonly<{ name: string; does: string }>>>
  /** How many portions it takes, which may be none. */
  takes: (portions: number) => string
  /** Of a feast: what goes into it besides, or that anything of the kind does. */
  and: (thing: string) => string
  andGood: string
  lacks: Readonly<Record<"food" | "good", string>>
  isPicked: string
  has: (portions: number, heads: number) => string
  pick: string
  /** What E does, with which it is now. */
  does: (now: string) => string
  /** On the slip: what it is to be, */
  tonight: Readonly<Record<Exclude<Dish, "usual">, string>>
  /** that there is too little food for it, or none at all, or nothing good for a feast, */
  short: Readonly<Record<Dish | "good", string>>
  /** and what it is in the end, if there was too little for what was picked. */
  fellShort: Readonly<Record<Exclude<Dish, "feast">, string>>
  /** By guests, at the table. */
  says: Readonly<Record<Dish, readonly string[]>>
}>

export const STOVE_WORDS: Readonly<Record<Locale, StoveWords>> = {
  en: {
    title: "What's for dinner?",
    dishes: {
      soup: {
        name: "Thin soup",
        does: "Saves food. Nobody will be happier for it",
      },
      usual: {
        name: "The usual",
        does: "Everybody is happier for a day",
      },
      feast: {
        name: "A feast",
        does: "Everybody is much happier, for two days, and guests pay for it",
      },
    },
    takes: (portions) =>
      portions === 0
        ? "What breakfast left, and water"
        : portions === 1
          ? "1 portion"
          : `${portions} portions`,
    and: (thing) => `and ${thing}`,
    andGood: "and something good",
    lacks: {
      food: "Not enough food",
      good: "Nothing good in the chest: peaches, wine or coffee",
    },
    isPicked: "Tonight",
    has: (portions, heads) =>
      `${heads} to feed, and ${portions === 1 ? "1 portion" : `${portions} portions`} for it`,
    pick: "have it tonight",
    does: (now) => `Choose dinner (now: ${now.toLowerCase()})`,
    tonight: {
      soup: "Tonight there is thin soup.",
      feast: "Tonight there is a feast.",
    },
    short: {
      soup: "There is nothing to cook. No dinner tonight, unless some food comes home.",
      usual: "There is too little food for the usual dinner: it will be soup.",
      feast: "There is too little food for a feast yet.",
      good: "The feast still needs something good: peaches, wine or coffee.",
    },
    fellShort: {
      soup: "There was too little for more than soup.",
      usual: "There was too little for a feast. It is the usual.",
    },
    says: {
      soup: [
        "I can see the bottom. It has a pattern.",
        "Somebody showed this water a carrot.",
        "It's hot. I'll say that for it.",
        "I found the bean. Do I win something?",
      ],
      usual: [
        "Hot food, on a plate. We've made it.",
        "Pass the salt. There's salt!",
        "I don't know what it is. I like it.",
      ],
      feast: [
        "I've undone a button. I'm not sorry.",
        "Is it somebody's birthday? Say it's mine.",
        "Put it on my bill. Put it on twice.",
        "I may live here now. Tell the desk.",
      ],
    },
  },
  es: {
    title: "¿Qué hay de cena?",
    dishes: {
      soup: {
        name: "Sopa aguada",
        does: "Ahorra comida. No alegrará a nadie",
      },
      usual: {
        name: "Lo de siempre",
        does: "Todos están más contentos durante un día",
      },
      feast: {
        name: "Un banquete",
        does: "Todos están mucho más contentos, dos días, y los huéspedes lo pagan",
      },
    },
    takes: (portions) =>
      portions === 0
        ? "Lo que quedó del desayuno, y agua"
        : portions === 1
          ? "1 ración"
          : `${portions} raciones`,
    and: (thing) => `y ${thing}`,
    andGood: "y algo bueno",
    lacks: {
      food: "No hay comida suficiente",
      good: "No hay nada bueno en el baúl: melocotón, vino o café",
    },
    isPicked: "Esta noche",
    has: (portions, heads) =>
      `${heads === 1 ? "1 boca" : `${heads} bocas`}, y ${portions === 1 ? "1 ración" : `${portions} raciones`} para la cena`,
    pick: "cenar eso",
    does: (now) => `Elegir la cena (ahora: ${now.toLowerCase()})`,
    tonight: {
      soup: "Esta noche hay sopa aguada.",
      feast: "Esta noche hay banquete.",
    },
    short: {
      soup: "No hay nada que cocinar. Hoy no se cena, si nadie trae comida.",
      usual: "No hay comida para la cena de siempre: habrá sopa.",
      feast: "Aún falta comida para un banquete.",
      good: "Al banquete aún le falta algo bueno: melocotón, vino o café.",
    },
    fellShort: {
      soup: "No había para más que sopa.",
      usual: "No había para un banquete. Es lo de siempre.",
    },
    says: {
      soup: [
        "Se ve el fondo. Tiene un dibujo.",
        "A esta agua le enseñaron una zanahoria.",
        "Está caliente. Eso hay que reconocerlo.",
        "He encontrado la alubia. ¿Gano algo?",
      ],
      usual: [
        "Comida caliente, en un plato. Lo hemos logrado.",
        "Pásame la sal. ¡Hay sal!",
        "No sé qué es. Me gusta.",
      ],
      feast: [
        "Me he soltado un botón. No me arrepiento.",
        "¿Es el cumpleaños de alguien? Diga que es el mío.",
        "Apúntelo en mi cuenta. Dos veces.",
        "Puede que ahora viva aquí. Avise en recepción.",
      ],
    },
  },
}
