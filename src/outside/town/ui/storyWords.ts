import type { StoryLineId } from "@/src/outside/town/sim/storyLines"
import type {
  CarriedThing,
  FetchedThing,
  StoryThing,
} from "@/src/outside/town/sim/storyThings"
import type { Locale } from "@/src/shared/ui/locale"

/*
 * The words of the stories at the inn: what is said, and what the things are called that they are
 * about. It goes into the words of the town: see townWords.ts.
 */

export type StoryWords = Readonly<{
  lines: Readonly<Record<StoryLineId, readonly string[]>>
  loot: Readonly<Record<StoryThing, string>>
  uses: Readonly<Record<StoryThing, string>>
  /** On the slip: what it is, and where, or where to. */
  wishes: Readonly<Record<StoryThing, (place: string) => string>>
  /** What was asked for has been brought. */
  isHere: string
  /** What E does with it at the inn, */
  gives: Readonly<Record<FetchedThing, string>>
  /** or out there where it is to be left, and what one notices afterwards. */
  errands: Readonly<
    Record<CarriedThing, Readonly<{ leave: string; after: string }>>
  >
}>

/** At the beginning of a sentence. */
const cap = (text: string) => text[0].toUpperCase() + text.slice(1)

export const STORY_WORDS: Readonly<Record<Locale, StoryWords>> = {
  en: {
    lines: {
      ambroseSignAsks: [
        "I had a sign. PANS MENDED. TUESDAYS. All my own lettering.",
        "It's still in the workshop, on the shelf. I took it down to mend it. On a Monday.",
        "People walk straight past me in here. How should they know what I am?",
      ],
      ambroseSignWaits: [
        "My sign is in the workshop, on the shelf. It's the one that says Tuesdays.",
      ],
      ambroseSignGets: [
        "There it is. The D is crooked. The D was always crooked.",
        "I'll put it up myself, in the lobby. You'd only ask me what day it is.",
      ],
      ambroseSignLate: [
        "I've written it on the back of a menu instead. PANS MENDED.",
        "There was no room for the day. So now they could come at any time. I hardly sleep.",
      ],
      ambroseKettleAsks: [
        "I owe somebody a jam pan. Mrs. Tack paid me for it in advance. Four dollars, in coins.",
        "It takes copper. There was a copper kettle at the camp in the forest, with a hole in it. I told them it wasn't worth mending.",
        "Bring me that kettle. I'd like to say sorry to it, and then hit it.",
      ],
      ambroseKettleWaits: [
        "A copper kettle, at the camp in the forest. You'll know it by the hole.",
      ],
      ambroseKettleGets: [
        "Look at that hole. You could read the paper through it.",
        "Give me a day or two. A kettle has to get used to the idea.",
        "The lid is left over. I'll hang it in the lobby. It's never the lid's fault.",
      ],
      ambroseKettleLate: [
        "I've told Mrs. Tack's four dollars that it will be a while.",
        "They're in a cup on my table. At night I turn the handle to the wall.",
      ],
      ambrosePanAsks: [
        "It's done. The jam pan. You can see your face in it. I've stopped looking.",
        "Mrs. Tack is at the diner. She said she'd sit there until it was ready, and she's a woman of her word.",
        "Would you stand it on the counter for her? She won't look up. She never did. She's a nodder.",
      ],
      ambrosePanWaits: [
        "The pan goes to the diner, on the counter. Handle to the right. She's particular.",
      ],
      ambrosePanGets: [
        "You took it there? And? Did she nod?",
        "No. No, she wouldn't, not to you. She'll want to try it first.",
        "I've hung her ticket where the pan was. It says PAID. I go and read it now and then.",
        "And put your ten dollars away. I don't take money for mending from this house.",
      ],
      ambrosePanLate: [
        "I've hung Mrs. Tack's pan up in my room. She has waited this long.",
        "It's a good pan. It's only in the wrong place. I didn't say anything to it.",
      ],
      basilStarterAsks: [
        "I haven't been quite honest with you about the cold room.",
        "I wasn't alone in there. There was Gerald.",
        "Gerald is my sourdough. He's thirty-one. When you came I ran for it, and I left him behind on the shelf. In his jar.",
      ],
      basilStarterWaits: [
        "Gerald is in the cold room at the diner, on the shelf. Do talk to him on the way.",
      ],
      basilStarterGets: [
        "Gerald! Look at you. You've hardly risen.",
        "He isn't speaking to me. That's fair.",
        "He'll live in the lobby, where he can hear people. And there will be a loaf more each day. Thank him, not me.",
      ],
      basilStarterLate: [
        "I've started a new one. Flour, water, a jar.",
        "I haven't given it a name. It knows why.",
      ],
      basilButterAsks: [
        "Bread I can do. But look at what they have to put on it here. More bread.",
        "There's an ice box at the gas station, out by the pumps. I used to get my butter there.",
        "One pound will do. If it says margarine, leave it where it is, and wash your hands.",
      ],
      basilButterWaits: [
        "Butter. In the ice box, out by the pumps. Not margarine. I'd know.",
      ],
      basilButterGets: [
        "That's butter. Give me a moment, please.",
        "I'll put out a dish of it in the lobby. Everybody may have some. SOME.",
      ],
      basilButterLate: [
        "I've told the guests that we eat it dry here. On principle.",
        "It's a good principle. One of them wrote it down.",
      ],
      basilTinAsks: [
        "I have a sister. Olive. She drives the school bus.",
        "Eleven years ago she made my plaited loaf with margarine. I said something. She said something. Then she drove off.",
        "The bus is on the old logging road. I've baked her one, properly. Put it by the door, would you? Three knocks, a pause, three knocks. I have that from her.",
      ],
      basilTinWaits: [
        "The tin goes to the bus on the old logging road. Three knocks, a pause, three. And then you go. She won't be watched.",
      ],
      basilTinBetween: [
        "You knocked? The way I said? And nobody said anything. No. No, she wouldn't.",
      ],
      basilTinGets: [
        "The tin was at the front door this morning. Empty. Washed up. With a note in it.",
        'It says: "Needed salt. O."',
        "She has insulted me. In writing. I'm having it framed.",
      ],
      basilTinLate: [
        "I've eaten Olive's loaf myself. With soup.",
        "It needed salt.",
      ],
    },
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
    wishes: {
      panSign: (place) => `Ambrose misses his sign. It's ${place}.`,
      kettle: (place) =>
        `Ambrose wants a kettle with a hole in it. ${cap(place)}.`,
      jamPan: (place) => `Mrs. Tack gets her jam pan. She's ${place}.`,
      starter: (place) => `Gerald is still ${place}. Basil is ashamed.`,
      butter: (place) => `Butter for Basil, ${place}. Not margarine.`,
      breadTin: (place) => `A loaf for Olive. Her bus is ${place}.`,
    },
    isHere: "It's here. Now for whoever wants it.",
    gives: {
      panSign: "Give Ambrose his sign",
      kettle: "Give Ambrose the kettle",
      starter: "Give Gerald back to Basil",
      butter: "Give Basil the butter",
    },
    errands: {
      jamPan: {
        leave: "Stand the pan on the counter, handle to the right",
        after:
          "There's a stool pulled up to it, and a cold cup with lipstick on it.",
      },
      breadTin: {
        leave:
          "Put the tin down. Knock three times, wait, and three times again",
        after: "Nobody opens. But somebody in there turns a radio down.",
      },
    },
  },
  es: {
    lines: {
      ambroseSignAsks: [
        "Yo tenía un letrero. ARREGLO SARTENES. LOS MARTES. Las letras las pinté yo.",
        "Sigue en el taller, en el estante. Lo descolgué para arreglarlo. Un lunes.",
        "Aquí la gente me pasa por delante sin más. ¿Cómo van a saber lo que soy?",
      ],
      ambroseSignWaits: [
        "Mi letrero está en el taller, en el estante. Es el que dice los martes.",
      ],
      ambroseSignGets: [
        "Aquí está. La G está torcida. La G siempre estuvo torcida.",
        "Lo cuelgo yo, en el vestíbulo. Usted solo me preguntaría qué día es.",
      ],
      ambroseSignLate: [
        "Al final lo he escrito detrás de una carta del restaurante. ARREGLO SARTENES.",
        "El día no cabía. Así que ahora pueden venir cuando quieran. Casi no duermo.",
      ],
      ambroseKettleAsks: [
        "Debo una olla para mermelada. La señora Tachuela me la pagó por adelantado. Cuatro dólares, en monedas.",
        "Para eso hace falta cobre. En el campamento del bosque había una tetera de cobre con un agujero. Les dije que no valía la pena arreglarla.",
        "Tráigame esa tetera. Quisiera pedirle perdón, y luego darle martillazos.",
      ],
      ambroseKettleWaits: [
        "Una tetera de cobre, en el campamento del bosque. La reconocerá por el agujero.",
      ],
      ambroseKettleGets: [
        "Mire qué agujero. Por ahí se podría leer el periódico.",
        "Deme un día o dos. Una tetera tiene que hacerse a la idea.",
        "Sobra la tapa. La cuelgo en el vestíbulo. La tapa nunca tiene la culpa.",
      ],
      ambroseKettleLate: [
        "Les he dicho a los cuatro dólares de la señora Tachuela que la cosa va para largo.",
        "Los tengo en una taza, en la mesa. De noche le pongo el asa contra la pared.",
      ],
      ambrosePanAsks: [
        "Ya está. La olla para mermelada. Uno se ve la cara en ella. Yo he dejado de mirar.",
        "La señora Tachuela está en la cafetería. Dijo que esperaría sentada hasta que estuviera lista, y es mujer de palabra.",
        "¿Se la pondría en la barra? No levantará la vista. Nunca lo hizo. Ella es de asentir.",
      ],
      ambrosePanWaits: [
        "La olla va a la cafetería, encima de la barra. Con el asa a la derecha. Ella se fija.",
      ],
      ambrosePanGets: [
        "¿La ha llevado? ¿Y? ¿Asintió?",
        "No. Claro que no, a usted no. Primero querrá probarla.",
        "Donde estaba la olla he colgado su recibo. Dice PAGADO. De vez en cuando voy a leerlo.",
        "Y guárdese los diez dólares. A esta casa no le cobro los arreglos.",
      ],
      ambrosePanLate: [
        "He colgado la olla de la señora Tachuela en mi habitación. Si ya ha esperado hasta ahora…",
        "Es una buena olla. Solo que no está en su sitio. No le he dicho nada.",
      ],
      basilStarterAsks: [
        "Con lo de la cámara fría no fui del todo sincero.",
        "No estaba solo allí dentro. Estaba Gerardo.",
        "Gerardo es mi masa madre. Tiene treinta y un años. Cuando usted llegó eché a correr, y lo dejé en el estante. En su tarro.",
      ],
      basilStarterWaits: [
        "Gerardo está en la cámara fría de la cafetería, en el estante. Dele conversación por el camino.",
      ],
      basilStarterGets: [
        "¡Gerardo! Mírate. Si apenas has subido.",
        "No me habla. Es justo.",
        "Vivirá en el vestíbulo, que ahí oye a la gente. Y habrá un pan más al día. Las gracias, a él.",
      ],
      basilStarterLate: [
        "He empezado otra. Harina, agua, un tarro.",
        "No le he puesto nombre. Ella sabe por qué.",
      ],
      basilButterAsks: [
        "El pan es cosa mía. Pero mire lo que tienen aquí para ponerle. Más pan.",
        "En la gasolinera hay una nevera de hielo, fuera, junto a los surtidores. Ahí compraba yo la mantequilla.",
        "Con medio kilo basta. Si pone margarina, déjela donde está, y lávese las manos.",
      ],
      basilButterWaits: [
        "Mantequilla. En la nevera de hielo, junto a los surtidores. Margarina no. Yo lo noto.",
      ],
      basilButterGets: [
        "Eso es mantequilla. Deme un momento, por favor.",
        "Pondré un platito en el vestíbulo. Todos pueden coger un poco. UN POCO.",
      ],
      basilButterLate: [
        "Les he dicho a los huéspedes que aquí se come a secas. Por principios.",
        "Es un buen principio. Hay quien lo ha apuntado.",
      ],
      basilTinAsks: [
        "Tengo una hermana. Oliva. Conduce el autobús escolar.",
        "Hace once años hizo mi trenza con margarina. Yo dije una cosa. Ella dijo otra. Y arrancó.",
        "El autobús está en la vieja pista de los madereros. Le he hecho una como es debido. ¿Se la deja junto a la puerta? Tres golpes, una pausa, tres golpes. Eso lo aprendí de ella.",
      ],
      basilTinWaits: [
        "La lata va al autobús, en la vieja pista de los madereros. Tres golpes, una pausa, tres. Y luego se va. No le gusta que la miren.",
      ],
      basilTinBetween: [
        "¿Llamó? ¿Como le dije? Y nadie dijo nada. No. No, ella no diría nada.",
      ],
      basilTinGets: [
        "Esta mañana la lata estaba en la puerta. Vacía. Fregada. Con una nota dentro.",
        "Dice: «Le faltaba sal. O.»",
        "Me ha insultado. Por escrito. La voy a enmarcar.",
      ],
      basilTinLate: [
        "La trenza de Oliva me la he comido yo. Con sopa.",
        "Le faltaba sal.",
      ],
    },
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
    wishes: {
      panSign: (place) => `Ambrosio echa de menos su letrero. Está ${place}.`,
      kettle: (place) =>
        `Ambrosio quiere una tetera con un agujero. ${cap(place)}.`,
      jamPan: (place) => `La olla es para la señora Tachuela. Está ${place}.`,
      starter: (place) => `Gerardo sigue ${place}. A Basilio le da vergüenza.`,
      butter: (place) => `Mantequilla para Basilio, ${place}. Margarina no.`,
      breadTin: (place) => `Una trenza para Oliva. Su autobús está ${place}.`,
    },
    isHere: "Ya está aquí. Falta dárselo.",
    gives: {
      panSign: "Darle a Ambrosio su letrero",
      kettle: "Darle a Ambrosio la tetera",
      starter: "Devolverle Gerardo a Basilio",
      butter: "Darle a Basilio la mantequilla",
    },
    errands: {
      jamPan: {
        leave: "Poner la olla en la barra, con el asa a la derecha",
        after: "Hay un taburete arrimado, y una taza fría con carmín.",
      },
      breadTin: {
        leave: "Dejar la lata. Tres golpes, esperar, y otros tres",
        after: "Nadie abre. Pero alguien ahí dentro baja la radio.",
      },
    },
  },
}

/** What is said otherwise about the town that there was before, where all of it is somewhere else. */
export const STORIES_OF_OLD: Readonly<
  Record<
    Locale,
    Readonly<{
      lines: Partial<StoryWords["lines"]>
      errands: StoryWords["errands"]
    }>
  >
> = {
  en: {
    lines: {
      ambroseSignAsks: [
        STORY_WORDS.en.lines.ambroseSignAsks[0],
        "It's still in the hardware shop, on the shelf. I took it down to mend it. On a Monday.",
        STORY_WORDS.en.lines.ambroseSignAsks[2],
      ],
      ambroseSignWaits: [
        "My sign is in the hardware shop, on the shelf. It's the one that says Tuesdays.",
      ],
      ambroseKettleAsks: [
        STORY_WORDS.en.lines.ambroseKettleAsks[0],
        "It takes copper. Somebody had a picnic in the park, with a copper kettle that had a hole in it. I told them it wasn't worth mending.",
        STORY_WORDS.en.lines.ambroseKettleAsks[2],
      ],
      ambroseKettleWaits: [
        "A copper kettle, in the park, where they had their picnic. You'll know it by the hole.",
      ],
      ambrosePanAsks: [
        STORY_WORDS.en.lines.ambrosePanAsks[0],
        "Mrs. Tack is in the park, at the table. She said she'd sit there until it was ready, and she's a woman of her word.",
        "Would you stand it on the table for her? She won't look up. She never did. She's a nodder.",
      ],
      ambrosePanWaits: [
        "The pan goes to the park, on the table. Handle to the right. She's particular.",
      ],
      basilStarterAsks: [
        "I haven't been quite honest with you about the bakery.",
        ...STORY_WORDS.en.lines.basilStarterAsks.slice(1),
      ],
      basilStarterWaits: [
        "Gerald is in the bakery on the square, on the shelf. Do talk to him on the way.",
      ],
      basilButterAsks: [
        STORY_WORDS.en.lines.basilButterAsks[0],
        "There's a machine at the petrol station, out by the pumps. I used to get my butter there.",
        STORY_WORDS.en.lines.basilButterAsks[2],
      ],
      basilButterWaits: [
        "Butter. In the machine, out by the pumps. Not margarine. I'd know.",
      ],
      basilTinAsks: [
        ...STORY_WORDS.en.lines.basilTinAsks.slice(0, 2),
        "The bus is in the street by the lido. I've baked her one, properly. Put it by the door, would you? Three knocks, a pause, three knocks. I have that from her.",
      ],
      basilTinWaits: [
        "The tin goes to the bus in the street by the lido. Three knocks, a pause, three. And then you go. She won't be watched.",
      ],
    },
    errands: {
      ...STORY_WORDS.en.errands,
      jamPan: {
        leave: "Stand the pan on the table, handle to the right",
        after:
          "Somebody has wiped one place at it. There's a cold cup there, with lipstick on it.",
      },
    },
  },
  es: {
    lines: {
      ambroseSignAsks: [
        STORY_WORDS.es.lines.ambroseSignAsks[0],
        "Sigue en la ferretería, en el estante. Lo descolgué para arreglarlo. Un lunes.",
        STORY_WORDS.es.lines.ambroseSignAsks[2],
      ],
      ambroseSignWaits: [
        "Mi letrero está en la ferretería, en el estante. Es el que dice los martes.",
      ],
      ambroseKettleAsks: [
        STORY_WORDS.es.lines.ambroseKettleAsks[0],
        "Para eso hace falta cobre. En el parque merendaba gente con una tetera de cobre que tenía un agujero. Les dije que no valía la pena arreglarla.",
        STORY_WORDS.es.lines.ambroseKettleAsks[2],
      ],
      ambroseKettleWaits: [
        "Una tetera de cobre, en el parque, donde merendaban. La reconocerá por el agujero.",
      ],
      ambrosePanAsks: [
        STORY_WORDS.es.lines.ambrosePanAsks[0],
        "La señora Tachuela está en el parque, en la mesa. Dijo que esperaría sentada hasta que estuviera lista, y es mujer de palabra.",
        "¿Se la pondría en la mesa? No levantará la vista. Nunca lo hizo. Ella es de asentir.",
      ],
      ambrosePanWaits: [
        "La olla va al parque, encima de la mesa. Con el asa a la derecha. Ella se fija.",
      ],
      basilStarterAsks: [
        "Con lo de la panadería no fui del todo sincero.",
        ...STORY_WORDS.es.lines.basilStarterAsks.slice(1),
      ],
      basilStarterWaits: [
        "Gerardo está en la panadería de la plaza, en el estante. Dele conversación por el camino.",
      ],
      basilButterAsks: [
        STORY_WORDS.es.lines.basilButterAsks[0],
        "En la gasolinera hay una máquina, fuera, junto a los surtidores. Ahí compraba yo la mantequilla.",
        STORY_WORDS.es.lines.basilButterAsks[2],
      ],
      basilButterWaits: [
        "Mantequilla. En la máquina, junto a los surtidores. Margarina no. Yo lo noto.",
      ],
      basilTinAsks: [
        ...STORY_WORDS.es.lines.basilTinAsks.slice(0, 2),
        "El autobús está en la calle de la piscina. Le he hecho una como es debido. ¿Se la deja junto a la puerta? Tres golpes, una pausa, tres golpes. Eso lo aprendí de ella.",
      ],
      basilTinWaits: [
        "La lata va al autobús, en la calle de la piscina. Tres golpes, una pausa, tres. Y luego se va. No le gusta que la miren.",
      ],
    },
    errands: {
      ...STORY_WORDS.es.errands,
      jamPan: {
        leave: "Poner la olla en la mesa, con el asa a la derecha",
        after:
          "Alguien ha limpiado un sitio. Ahí hay una taza fría con carmín.",
      },
    },
  },
}
