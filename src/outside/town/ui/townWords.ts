import type { MapId } from "@/src/outside/combat/sim/yard/arena"
import type { LootId } from "@/src/outside/town/sim/place"
import type { Call, Tip } from "./townHud"
import type { Locale } from "@/src/shared/ui/locale"
import { STORY_WORDS } from "./storyWords"

/*
 * All that is said and written over the street of the town.
 */

export type TownWords = Readonly<{
  loot: Readonly<Record<LootId, string>>
  /** What each is good for. */
  uses: Readonly<Record<LootId, string>>
  /** Of what draws those who hunt. Nobody knows why it does. */
  draws: string
  /** What E does. */
  does: Readonly<{
    search: string
    fetchBag: string
    pump: string
    pumping: string
    takeCan: string
    canIsTooBig: string
    pumpIsDry: string
    siphon: string
    smallCanIsTooBig: string
    bagIsFull: string
    pickUp: string
    dropIsTooBig: string
  }>
  found: string
  pack: string
  empty: string
  unknown: string
  drag: string
  turn: string
  shove: string
  arrows: string
  take: string
  takeAll: string
  leave: string
  places_: (used: number, most: number) => string
  worth: (dollars: number) => string
  /** How far one's steps are heard with what one carries, from an empty backpack to a full one. */
  loud: Readonly<{ name: string; levels: readonly string[] }>
  home: string
  yourSuitcase: string
  friendsSuitcase: string
  dawn: string
  /** The clock at the top: how long one can still be outdoors. */
  outdoors: string
  outOfTime: string
  /** What is to be seen to at the inn, for who is out while a friend minds it. */
  calls: Readonly<Record<Call, string>>
  leaving: string
  leavingSomebody: string
  goHome: string
  keys: readonly (readonly [string, string])[]
}>

/**
 * What is said otherwise on trips that aren't for the inn. Nobody pays for anything there, so nothing has a price,
 * and the time of day isn't told.
 */
export type TripWords = Readonly<{
  /** What each thing is good for there. */
  uses: Readonly<Record<LootId, string>>
  /** So many things in there are still to be uncovered, which "take all" leaves. */
  toCome: (many: number) => string
  /** Few keys at a time, in place of all of them at once. */
  tips: Readonly<
    Record<
      Tip,
      readonly Readonly<{ keys: string; pad?: string; does: string }>[]
    >
  >
}>

export const TOWN_WORDS: Readonly<Record<Locale, TownWords>> = {
  en: {
    loot: {
      medicine: "Medicine",
      flour: "Sack of flour",
      ...{ food: "Food from the diner", fuel: "Can of fuel" },
      littleFuel: "Small can of fuel",
      water: "Bottled water",
      wood: "Wood",
      metal: "Scrap metal",
      money: "Money",
      ...{ comb: "Comb", soap: "Soap", book: "Book" },
      ...{ blanket: "Blanket", wine: "Bottle of wine" },
      tins: "Tinned peaches",
      ...STORY_WORDS.en.loot,
      ...{ burner: "Burner for a stove", pots: "Pots and pans" },
      ...{ battery: "Car battery", seal: "Rubber seal" },
      bandage: "Bandage",
      cartridges: "Cartridges",
      coffee: "Real coffee",
      silver: "Silver",
      painting: "Painting",
      trophy: "Stuffed trout",
      ...{ nailer: "Nail gun", shotgun: "Shotgun" },
      ...{ nailer1: "Better nail gun", nailer2: "Much better nail gun" },
      nailer3: "Ambrose's best nail gun",
      ...{ shotgun1: "Better shotgun", shotgun2: "Much better shotgun" },
      shotgun3: "Ambrose's best shotgun",
      ...{ nails: "Nails", shells: "Shells" },
    },
    uses: {
      medicine: "for whoever is ill",
      flour: "a day of bread",
      food: "four portions, one a day for each",
      water: "four portions, one a day for each",
      fuel: "keeps the generator running for days, and the lights on",
      littleFuel: "keeps the generator running for a day",
      wood: "to build with, and for a larger backpack",
      metal: "to build with, for a magazine or a mask filter",
      money: "",
      comb: "all its teeth. Guests like that in a comb",
      soap: "still in its paper",
      book: "somebody stopped at page 94",
      blanket: "warm, and hardly smells of dog",
      wine: "a good year. Nobody remembers which",
      tins: "guests buy them, syrup and all",
      ...STORY_WORDS.en.uses,
      burner: "for the stove of the kitchen",
      pots: "for the kitchen. Nobody cooks in their hands",
      battery: "for the scrubber. It has outlived its car",
      seal: "for the scrubber. It fits nearly everything, but only nearly",
      bandage: "good for a scratch. Nothing out here leaves one",
      cartridges: "for the pistol",
      coffee: "guests pay more for bread with it",
      silver: "sells well",
      painting: "sells very well",
      trophy: "for the lobby. It looks at you.",
      nailer: "quiet, and good at a distance",
      shotgun: "one of these is enough. All of the street hears it.",
      nailer1: "holds more nails",
      nailer2: "holds more nails, and takes them quickly",
      nailer3: "one nail for two of them",
      shotgun1: "holds more shells",
      shotgun2: "holds more shells, and takes them quickly",
      shotgun3: "reaches further. All of the street still hears it.",
      nails: "for the nail gun",
      shells: "for the shotgun",
    },
    draws: "They find you sooner with it.",
    does: {
      search: "Search",
      fetchBag: "Take it all back",
      pump: "Start the pump. It is loud",
      pumping: "Hold to fill it faster",
      takeCan: "Take the can of fuel",
      canIsTooBig:
        "The can is full, and needs four places together. Tab opens your backpack",
      pumpIsDry: "Not a drop left",
      siphon: "Hold to get the fuel out of it",
      smallCanIsTooBig:
        "It has fuel, but a small can needs two places. Tab opens your backpack",
      bagIsFull: "Nothing in there fits into your backpack. Tab opens it",
      pickUp: "Pick it up",
      dropIsTooBig: "It doesn't fit into your backpack. Tab opens it",
    },
    found: "Found",
    pack: "Backpack",
    empty: "Nothing left",
    unknown: "Not searched yet",
    drag: "drag to move",
    turn: "turn",
    shove: "shove",
    arrows: "Shift + arrows",
    take: "take or put back",
    takeAll: "take all",
    leave: "leave",
    places_: (used, most) => `${used} of ${most} places`,
    worth: (dollars) => `$${dollars}`,
    loud: {
      name: "Your steps",
      levels: ["quiet", "a little loud", "loud", "very loud"],
    },
    home: "Home",
    yourSuitcase: "Your suitcase",
    friendsSuitcase: "Your friend's",
    dawn: "It gets light soon. Whoever isn't home by then leaves everything out here.",
    outdoors: "Time left outdoors",
    outOfTime: "Out of time. Nobody can help you up now.",
    calls: {
      rings: "The phone rings at the inn",
      power: "The lights are out at the inn",
      waits: "Somebody waits at the desk",
      ill: "Somebody has fallen ill at the inn",
      fetched: "A car takes your ill guest away",
      air: "The air is bad at the inn",
      turns: "The air is turning. Get off the street",
      surges: "Bad air. They notice you from far off now",
    },
    leaving: "In you go",
    leavingSomebody: "Stay in the door to leave without them",
    goHome: "What you have counts once you are through the inn's door",
    keys: [
      ["WASD", "walk, which hardly anybody hears"],
      ["Shift", "run"],
      ["Mouse", "look, aim and shoot"],
      ["Space / right button", "roll"],
      ["R", "reload"],
      ["E", "search, help, free"],
      ["1 2 3", "take a weapon in hand"],
      ["Wheel", "next weapon"],
      ["Q", "last weapon"],
      ["Tab", "backpack"],
    ],
  },
  es: {
    loot: {
      medicine: "Medicina",
      flour: "Saco de harina",
      ...{ food: "Comida de la cafetería", fuel: "Bidón de gasóleo" },
      littleFuel: "Bidón pequeño de gasóleo",
      water: "Agua embotellada",
      wood: "Madera",
      metal: "Chatarra",
      money: "Dinero",
      ...{ comb: "Peine", soap: "Jabón", book: "Libro" },
      ...{ blanket: "Manta", wine: "Botella de vino" },
      tins: "Melocotón en lata",
      ...STORY_WORDS.es.loot,
      ...{ burner: "Quemador de cocina", pots: "Ollas y sartenes" },
      ...{ battery: "Batería de coche", seal: "Junta de goma" },
      bandage: "Venda",
      cartridges: "Cartuchos",
      coffee: "Café de verdad",
      silver: "Plata",
      painting: "Cuadro",
      trophy: "Trucha disecada",
      ...{ nailer: "Clavadora", shotgun: "Escopeta" },
      ...{ nailer1: "Clavadora mejor", nailer2: "Clavadora mucho mejor" },
      nailer3: "La mejor clavadora de Ambrosio",
      ...{ shotgun1: "Escopeta mejor", shotgun2: "Escopeta mucho mejor" },
      shotgun3: "La mejor escopeta de Ambrosio",
      ...{ nails: "Clavos", shells: "Cartuchos de escopeta" },
    },
    uses: {
      medicine: "para quien esté en cama",
      flour: "pan para un día",
      food: "cuatro raciones, una al día por cabeza",
      water: "cuatro raciones, una al día por cabeza",
      fuel: "el generador anda varios días, y hay luz",
      littleFuel: "el generador anda un día",
      wood: "para hacer obras, y para una mochila más grande",
      metal: "para hacer obras, un cargador o un filtro de máscara",
      money: "",
      comb: "no le falta un diente. Eso gusta en un peine",
      soap: "aún en su papel",
      book: "alguien lo dejó en la página 94",
      blanket: "abriga, y apenas huele a perro",
      wine: "de un buen año. Nadie recuerda cuál",
      tins: "los huéspedes lo compran, con almíbar y todo",
      ...STORY_WORDS.es.uses,
      burner: "para el fogón de la cocina",
      pots: "para la cocina. Nadie guisa en las manos",
      battery: "para el depurador. Ha durado más que su coche",
      seal: "para el depurador. Encaja casi en todo, pero solo casi",
      bandage: "para un rasguño. Aquí fuera nada deja solo eso",
      cartridges: "para la pistola",
      coffee: "con él pagan más por el pan",
      silver: "se vende bien",
      painting: "se vende muy bien",
      trophy: "para el vestíbulo. Te mira.",
      nailer: "silenciosa, y buena de lejos",
      shotgun: "con uno basta. La oye toda la calle.",
      nailer1: "le caben más clavos",
      nailer2: "le caben más clavos, y se carga pronto",
      nailer3: "un clavo para dos",
      shotgun1: "le caben más cartuchos",
      shotgun2: "le caben más cartuchos, y se carga pronto",
      shotgun3: "llega más lejos. La sigue oyendo toda la calle.",
      nails: "para la clavadora",
      shells: "para la escopeta",
    },
    draws: "Con esto te encuentran antes.",
    does: {
      search: "Registrar",
      fetchBag: "Recuperarlo todo",
      pump: "Encender el surtidor. Hace ruido",
      pumping: "Mantener para llenarlo antes",
      takeCan: "Coger el bidón",
      canIsTooBig:
        "El bidón está lleno, y pide cuatro sitios juntos. Tab abre tu mochila",
      pumpIsDry: "No queda ni gota",
      siphon: "Mantener para sacarle el gasóleo",
      smallCanIsTooBig:
        "Tiene gasóleo, pero un bidón pequeño pide dos sitios. Tab abre tu mochila",
      bagIsFull: "Nada de ahí cabe en tu mochila. Tab la abre",
      pickUp: "Recogerlo",
      dropIsTooBig: "No cabe en tu mochila. Tab la abre",
    },
    found: "Encontrado",
    pack: "Mochila",
    empty: "No queda nada",
    unknown: "Sin registrar",
    drag: "arrastrar",
    turn: "girar",
    shove: "empujar",
    arrows: "Mayús + flechas",
    take: "coger o devolver",
    takeAll: "coger todo",
    leave: "dejarlo",
    places_: (used, most) => `${used} de ${most} sitios`,
    worth: (dollars) => `$${dollars}`,
    loud: {
      name: "Tus pasos",
      levels: [...["silenciosos", "algo ruidosos", "ruidosos", "muy ruidosos"]],
    },
    home: "Casa",
    yourSuitcase: "Tu maleta",
    friendsSuitcase: "La de tu amigo",
    dawn: "Pronto amanece. Quien no esté en casa lo deja todo aquí.",
    outdoors: "Tiempo que te queda fuera",
    outOfTime: "Se acabó el tiempo. Ya nadie puede levantarte.",
    calls: {
      rings: "Suena el teléfono del hotel",
      power: "El hotel está sin luz",
      waits: "Alguien espera en recepción",
      ill: "Alguien ha enfermado en el hotel",
      fetched: "Un coche se lleva a quien estaba en cama",
      air: "En el hotel hay mal aire",
      turns: "El aire está cambiando. Sal de la calle",
      surges: "Mal aire. Ahora te notan desde lejos",
    },
    leaving: "Adentro",
    leavingSomebody: "Quédate en la puerta para entrar sin quien falta",
    goHome: "Lo que llevas cuenta al pasar por la puerta del hotel",
    keys: [
      ["WASD", "andar, que casi nadie lo oye"],
      ["Mayús", "correr"],
      ["Ratón", "mirar, apuntar y disparar"],
      ["Espacio / botón derecho", "rodar"],
      ["R", "recargar"],
      ["E", "registrar, ayudar, liberar"],
      ["1 2 3", "empuñar un arma"],
      ["Rueda", "la siguiente"],
      ["Q", "el arma de antes"],
      ["Tab", "mochila"],
    ],
  },
}

/** Where one lives in the diner itself. */
const REFUGE_WORDS: Readonly<Record<Locale, TownWords>> = {
  en: {
    ...TOWN_WORDS.en,
    goHome: "What you have counts once you are back in the diner",
  },
  es: {
    ...TOWN_WORDS.es,
    goHome: "Lo que llevas cuenta al volver a entrar en el restaurante",
  },
}
const WORDS_OF: Readonly<Partial<Record<MapId, typeof REFUGE_WORDS>>> = {
  refuge: REFUGE_WORDS,
}

/** All that is said and written about the town that is played, or about the one asked for. */
export const townWordsOf = (locale: Locale, map?: MapId): TownWords =>
  (map?.startsWith("twisted ")
    ? REFUGE_WORDS
    : ((map && WORDS_OF[map]) ?? TOWN_WORDS))[locale]
