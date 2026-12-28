import type { EventLineId, NoteId } from "@/src/game/sim/events/lines"
import type { MapId } from "@/src/outside/combat/sim/yard/arena"
import type { Locale } from "@/src/shared/ui/locale"

/*
 * All that is said and written about what a day brings in a game with a town: see
 * docs/story.md for what may be in it, and what never is.
 */

/** What is to be kept in mind of an event. */
export type ReminderId = "onlyOne" | "noDiner" | "ownAir" | "vote" | "walkAlong"

type Offer = Readonly<{
  /** What E does, */
  yes: string
  /** and what walking off does. */
  no: string
}>

export type EventWords = Readonly<{
  /** Each line in its parts: see lines.ts in src/game/sim/events. */
  lines: Readonly<Record<EventLineId, readonly string[]>>
  offers: Partial<Readonly<Record<EventLineId, Offer>>>
  /** What is told to everybody, about a thing, a room by its number, or nothing. */
  notes: Readonly<Record<NoteId, (what: string | null) => string>>
  /** On the slip, of who isn't back: which room, and where they were going, if that has a name. */
  missing: (room: string, place: string | null) => string
  /** On the slip, for as long as it holds: it is of this room, if of one. */
  reminders: Readonly<Record<ReminderId, (room: string | null) => string>>
  /** On the slip, for as long as the filter is full: the scrubber coughs, or stands still. */
  filter: Readonly<Record<"coughs" | "stands", string>>
  /** On the slip, of who is ill: what is heard, what they need and where that is, */
  fever: Readonly<{
    coughs: (room: string) => string
    needs: (room: string, place: string | null) => string
    /** that there is some here, */
    isHere: (room: string) => string
    /** and by when. */
    until: (when: Readonly<{ hour: number; isTomorrow: boolean }>) => string
  }>
  does: Readonly<
    Record<"pickUp" | "talk" | "goOn" | "end", string> & {
      clean: (percent: number) => string
    }
  >
  knocks: string
  counts: (number: number) => string
  /** Whom they call by name, and what those say to that. */
  names: readonly string[]
  greets: (name: string) => string
  isNamed: readonly string[]
  /** What those say who don't get a room. */
  sentAway: readonly string[]
}>

const NAMES = [
  "Walter Pim",
  "Agnes Dollop",
  "Hubert Loaf",
  "Dorothea Plum",
  "Cornelius Bun",
  "Mabel Thimble",
  "Otto Crumb",
  "Winifred Peel",
] as const

const BED_FOR = {
  yes: "Give them a room. The others go",
  no: "Or walk off, and hear the others",
}
const CAMA_POR = {
  yes: "Darles una habitación. Los otros se van",
  no: "O alejarse, y escuchar a los otros",
}

export const EVENT_WORDS: Readonly<Record<Locale, EventWords>> = {
  en: {
    lines: {
      noMaskAsks: [
        "Good morning! I seem to have come out without my mask. Silly.",
        "It smells so clean out here. I've been having ever so much of it.",
        "I have no money. Could I stand somewhere until I'm myself again?",
      ],
      noMaskIsOdd: ["Shh. I had it at four hundred, and then you came."],
      noMaskThanks: [
        "I'm told I was a little odd today. I do apologise to the wall.",
        "Here, take this. I don't know why I was carrying it.",
      ],
      hoseCaught: [
        "Ah. You're up. I was only looking at your generator.",
        "With a hose, yes. It's for my car. I'd like to be further away by Tuesday.",
        "I can pay for it. Or I put it back, and we never speak of this at breakfast.",
      ],
      hoseFound: [
        "Drops? In front of my door? How strange. I sleep very deeply.",
        "All right. It was me. I have money. Please don't tell the others.",
      ],
      wentOutThanks: [
        "I only sat down for a minute. Then I couldn't think what comes after sitting.",
        "You came out for me. Nobody has ever come out for me. Please take this.",
      ],
      wentOutIsOdd: ["…"],
      bedForFuel: [
        "One room, please. Not next to them. Not above them either.",
        "It's them or us, I'm afraid. They know what they did at the car wash.",
        "There's a full can of fuel in it for you.",
      ],
      bedForFood: [
        "A room, please. And we'd sleep better if those two weren't in the building.",
        "We shared a tent with them for a week. We won't be sharing a roof.",
        "We've got a box of food we could leave with you. Most of it is soup.",
      ],
      bedForMedicine: [
        "Do you have a room? Don't tell the others that we asked. They'll ask as well.",
        "They hum. All night, the same bit. We can't be in one house with that.",
        "We'd give you our medicine. We only need it when they're near.",
      ],
      bedForMetal: [
        "We were here first. We held the door for them, that's all.",
        "Somebody sleeps in the car tonight, and it's a small car, and it's theirs.",
        "We have scrap metal. Good scrap. Some of it was a tuba.",
      ],
      bedNotReady: [
        "We'll wait until a room is made up. If they can stand there, so can we.",
      ],
      feverAsks: [
        "Don't come too near. Or do, I'm warm enough for two.",
        "It's a fever. I've had it before. There is a medicine for it, and then I'm no trouble at all.",
        "I passed an ambulance on my way here, in the woods beyond the diner. Stuck, doors open. White box, red cross. If you happen to be out there.",
      ],
      feverWaits: [
        "The ambulance, in the woods beyond the diner. I'd go myself, but look at me.",
      ],
      feverThirsts: [
        "I keep thinking of water. Just a glass of it, with nothing in it.",
      ],
      feverGets: [
        "You went out there? For me? I only asked to be polite.",
        "Give it a night or two. I'll be on my feet again, and you'll be on my bill for once.",
      ],
      feverBetter: ["Better. I counted all of my toes this morning."],
      feverUp: [
        "Look at that. Both feet, on a floor, by choice.",
        "This is for you. Don't argue, I've seen what your soup costs.",
        "And you go out there, don't you? I've written down where I saw something. I won't be going back for it.",
      ],
      feverGoes: [
        "They have a bed for me, and somebody who reads to one. You did look in on me. I won't forget that.",
      ],
      hallowayAsks: [
        "Have you met Mr Halloway? He's sitting right here. Please, don't get up, Mr Halloway.",
        "He's very quiet. He has walked all the way, and he'd like to sit until the evening.",
        "And he'd like a glass of water. He'd never ask for it himself.",
      ],
      hallowayWaits: [
        "Mr Halloway would like a glass of water. He says he can wait until there is some.",
      ],
      onlyOneAsks: [
        "A room. And then nobody. I can't sleep with people about, they breathe.",
        "Those who are here already I'll put up with. I've listened at their doors.",
        "$160, at ten tonight, if nobody else gets a room until then. I'll hear it if they do.",
      ],
      onlyOneWaits: [
        "I'll take a room as soon as one is made up. Don't hurry. Do it quietly.",
      ],
      receiptAsks: [
        "I stayed here in the spring. I'd like my money back, please.",
        "There was a hair on the pillow. It wasn't one of mine. I've brought it.",
        "It's $45. Or I stand here and tell people about it. I have a clear voice.",
      ],
      receiptWaits: [
        "You haven't got $45? I can wait. I've waited since the spring.",
      ],
      noDinerAsks: [
        "Good morning! Three for breakfast, please. By the window, if there is one.",
        "We've been walking towards a diner since Thursday. This is it, isn't it?",
        "There's a table. There are chairs. Don't tell us it isn't a diner.",
      ],
      noDinerWaits: [
        "The kitchen's out? That's all right. They always say that.",
      ],
      ownAirAsks: [
        "Ah. You've heard it. It makes its own air. Everybody blames the air, but it's the damp.",
        "It's a fan, a colander and most of your spare fuses. I've never felt better.",
        "I'm told it eats a little. I could pay for that. $70, until eight tonight?",
      ],
      voteAsks: [
        "We had a vote. You weren't there. It was about you.",
        "Somebody is to stay in until five. Whenever you all go out, we sit and look at the door, and then somebody starts to sing. It was unanimous. One of us put up both hands.",
        "We've passed a hat round. $20 a head, at five, if you give us your word and keep it. The hat stays with us until then.",
      ],
      walkAsks: [
        "I'm being collected. From the pumps, at ten past two. It was arranged.",
        "I'm told that one doesn't go out alone any more. So I've put my coat on, and I'm asking.",
        "Whoever goes out next could walk me there. You needn't wait with me. I'm good at waiting.",
      ],
      walkWaits: ["I'm ready. I've been ready since Tuesday."],
      countAsks: [
        "Shh. I'm counting us. I do it every night, and every night it comes out right.",
        "Not tonight. Tonight there's one too many. I've been round twice.",
        "If somebody counted along, I wouldn't have to knock. You take the odd ones.",
      ],
    },
    offers: {
      feverThirsts: {
        yes: "Bring them a glass. It takes a portion of water, and gives them some hours",
        no: "Or walk off, and keep the water",
      },
      bedForFuel: BED_FOR,
      bedForFood: BED_FOR,
      bedForMedicine: BED_FOR,
      bedForMetal: BED_FOR,
      noMaskAsks: {
        yes: "Let them in. They look thirsty",
        no: "Or walk off, and leave them out there",
      },
      hoseCaught: {
        yes: "Let them pay for it",
        no: "Or walk off: they put it back, and leave tomorrow",
      },
      hoseFound: { yes: "Take the money", no: "Or walk off, and say no more" },
      hallowayAsks: {
        yes: "Bring him a glass. It takes a portion of water, and he keeps the seat until evening",
        no: "Or walk off: nobody is sitting there",
      },
      onlyOneAsks: {
        yes: "Agree. The $160 comes at 22:00, unless anybody else has got a room by then",
        no: "Or walk off, and keep the rooms for whoever comes",
      },
      receiptAsks: {
        yes: "Give them their $45",
        no: "Or walk off, and let them tell everybody in the lobby",
      },
      noDinerAsks: {
        yes: "Serve them. It takes 3 portions of food, and they do tip",
        no: "Or walk off. They'll sit down to whatever is set out, until ten past nine",
      },
      ownAirAsks: {
        yes: "Take the $70, and let it run until 20:00",
        no: "Or walk off, and pull its plug. They'll mind, and leave tomorrow",
      },
      voteAsks: {
        yes: "Give them your word. Somebody has to stay in until 17:00, and then they pay",
        no: "Or walk off. Whoever had to ask will mind",
      },
      walkAsks: {
        yes: "Take them along to the pumps, on the next trip. They walk behind you, and pay for the company",
        no: "Or walk off. They'll go alone, and come back very thirsty",
      },
      countAsks: {
        yes: "Count along. Stay beside them from door to door, and nobody else is woken. Two are faster",
        no: "Or walk off, and send them to bed. They'll mind, and leave tomorrow",
      },
    },
    notes: {
      noMaskKnocks: () => "Somebody is knocking at the front door.",
      noMaskLeft: (what) =>
        `Your visitor has gone, and has left something on the desk: ${what}.`,
      hoseHeard: () => "Something gurgles, out by the generator.",
      hoseLess: () =>
        "There is less in the generator than last night. And something has dripped.",
      wentOutGoes: (room) => `Room ${room} is going out for a short walk.`,
      wentOutMissing: (room) =>
        `Room ${room} went out for a short walk, and isn't back.`,
      wentOutBack: (room) =>
        `Room ${room} has checked out. They didn't say a word.`,
      bedsTwo: () =>
        "Two groups have come in at once. Each wants a room, and not with the other here.",
      bedsGiven: (what) => `For the house: ${what}.`,
      bedsBothGo: () => "Both groups have gone, on opposite sides of the road.",
      pantryHeard: () => "Something is pattering about in the supply closet.",
      pantryLess: () =>
        "There is a box of food fewer. It was opened from the inside.",
      pantryCaught: () =>
        "It's out on the grass now, still rolled up. It smells of biscuits.",
      filterCoughs: () => "The scrubber is coughing, out by the generator.",
      filterStands: () => "The scrubber has choked. It stands still.",
      filterClean: () =>
        "The scrubber breathes again. All that orange came out of it.",
      feverComes: (room) => `Somebody is coughing in room ${room}.`,
      feverTaken: (room) =>
        `A car has come for room ${room}, with somebody kind in it.`,
      hallowayCame: () =>
        "Someone in the lobby is introducing a friend to you. There is only one of them.",
      hallowayPaid: () =>
        "Nobody has left. He put money on the seat, and thanks you for the water.",
      hallowayHurt: () => "Nobody has left. He shut the door rather hard.",
      hallowayTired: () =>
        "Nobody has left. He had waited for long enough, his friend says.",
      onlyOneCame: () =>
        "Somebody has come in, and has asked everybody in the lobby to be further away.",
      onlyOneBroken: () =>
        "Somebody else has a room now. There won't be any $160.",
      onlyOneKept: () => "It's late, and nobody else came. The $160 is yours.",
      receiptCame: () =>
        "Somebody has come in with a receipt, and a very small envelope.",
      receiptHeard: () => "Another guest has been shown the hair.",
      receiptPaid: () =>
        "They've gone, with their $45. The envelope is on the desk. It's yours now.",
      noDinerCame: () =>
        "Three people have come in and are waiting to be seated.",
      noDinerFed: () =>
        "They've gone, and left a tip under the plate: where something lies out there.",
      noDinerAte: () =>
        "The three have helped themselves. What's left is a thin breakfast.",
      noDinerLeft: () => "The three have gone. The service was slow, they say.",
      ownAirRuns: () =>
        "The lights have gone a little yellow, and the generator is out of breath.",
      ownAirPulled: () =>
        "The plug is out, and the lights are white again. Somebody is packing.",
      ownAirOver: () =>
        "Whatever was humming in there has stopped, with a pop.",
      voteHeld: () =>
        "There has been a show of hands among the guests. One of them is coming down.",
      voteLost: () =>
        "The guests have been told that nobody promised anything. It's in the minutes.",
      voteBroken: () =>
        "Nobody was in. The guests have kept their money, and held a second vote.",
      voteKept: () =>
        "It's five. The guests have voted to pay up. It was close.",
      walkCoat: () =>
        "One of the guests has put a coat on, and is going to the front door.",
      walkAlone: (room) => `Room ${room} has set out for the pumps, alone.`,
      walkPaid: (room) =>
        `Room ${room} is back. Nobody came. It'll be Thursday, then. There's $60 on the desk, for the company.`,
      walkLost: (room) =>
        `Room ${room} has found the way back alone, and would rather not talk about it.`,
      walkThirsty: (room) =>
        `Room ${room} is back. Nobody came. They went straight for the water.`,
      countBegins: () =>
        "Somebody is going from door to door in the hallway, and knocking. There's counting.",
      countRight: () =>
        "It comes out right. They had counted themselves twice. There's $40 for the trouble.",
      countWrong: () =>
        "The count is over. It was one too many again, and not everybody has slept through it.",
      countSent: () =>
        "The count has been called off. It'll have to do as it is.",
    },
    missing: (room, place) =>
      `Room ${room} isn't back from a short walk${place ? `, ${place}` : ""}.`,
    reminders: {
      onlyOne: (room) =>
        `Room ${room} pays to be the last: no room for anybody else until 22:00.`,
      noDiner: () =>
        "Three are waiting to be served. They'll sit down to whatever is set out.",
      ownAir: () =>
        "The generator burns three times as much. Something is plugged in, in one of the rooms.",
      vote: () =>
        "Somebody has to stay in until 17:00. The guests pay for that.",
      walkAlong: (room) =>
        `Room ${room} is coming along to the pumps, with whoever goes out next.`,
    },
    filter: {
      coughs: "The scrubber is coughing. Its filter has to be cleaned by hand.",
      stands: "The scrubber stands still until somebody cleans its filter.",
    },
    fever: {
      coughs: (room) =>
        `Room ${room} stays in bed, and coughs. Somebody should look in.`,
      needs: (room, place) =>
        `Room ${room} is in bed with a fever, and needs medicine.${place ? ` There is some ${place}.` : ""}`,
      isHere: (room) =>
        `Room ${room} is in bed with a fever. There is medicine here: bring it to them.`,
      until: ({ hour, isTomorrow }) =>
        `There is time until ${isTomorrow ? "tomorrow" : "this"} evening, ${hour}:00.`,
    },
    does: {
      ...{ pickUp: "Pick it up", talk: "Talk", goOn: "Go on", end: "Right" },
      clean: (percent) =>
        `Hold to clean the filter${percent > 0 ? `: ${percent}%` : ""}`,
    },
    knocks: "Knock, knock.",
    counts: (number) => `… ${number} …`,
    names: NAMES,
    greets: (name) => `You're ${name}.`,
    sentAway: [
      "We'd have been lovely guests. Ask anybody but them.",
      "Give them our regards. No, don't.",
      "We didn't like the wallpaper anyway.",
    ],
    isNamed: ["I never told anybody that.", "Do we know each other?"],
  },
  es: {
    lines: {
      noMaskAsks: [
        "¡Buenos días! Creo que he salido sin mi máscara. Qué tontería.",
        "Aquí fuera huele tan limpio. Llevo un buen rato hinchándome.",
        "No tengo dinero. ¿Podría quedarme de pie en algún sitio hasta que se me pase?",
      ],
      noMaskIsOdd: ["Chis. Iba por cuatrocientos, y ha llegado usted."],
      noMaskThanks: [
        "Me dicen que hoy he estado algo raro. Le pido disculpas a la pared.",
        "Tenga, quédese con esto. No sé por qué lo llevaba encima.",
      ],
      hoseCaught: [
        "Ah. Sigue usted en pie. Solo miraba su generador.",
        "Con una manguera, sí. Es para mi coche. Me gustaría estar más lejos antes del martes.",
        "Puedo pagarlo. O lo devuelvo, y no se habla de esto en el desayuno.",
      ],
      hoseFound: [
        "¿Gotas? ¿Delante de mi puerta? Qué raro. Yo duermo como un tronco.",
        "Está bien. Fui yo. Tengo dinero. No se lo diga a los demás, por favor.",
      ],
      wentOutThanks: [
        "Solo me senté un minuto. Y luego no se me ocurría qué viene después de sentarse.",
        "Ha salido a buscarme. A mí nunca me había buscado nadie. Tenga, por favor.",
      ],
      wentOutIsOdd: ["…"],
      bedForFuel: [
        "Una habitación, por favor. Que no esté al lado de la suya. Ni encima.",
        "O ellos o nosotros, me temo. Ya saben lo que hicieron en el túnel de lavado.",
        "Hay un bidón lleno de gasóleo para usted.",
      ],
      bedForFood: [
        "Una habitación, por favor. Y dormiríamos mejor sin esos dos en el edificio.",
        "Compartimos una tienda de campaña con ellos una semana. Un techo, no.",
        "Podemos dejarle una caja de comida. Casi todo es sopa.",
      ],
      bedForMedicine: [
        "¿Tiene habitación? No les diga a los otros que hemos preguntado. Preguntarán también.",
        "Tararean. Toda la noche, el mismo trozo. No podemos estar en una casa con eso.",
        "Le daríamos nuestra medicina. Solo la necesitamos cuando están cerca.",
      ],
      bedForMetal: [
        "Nosotros llegamos primero. Solo les sujetamos la puerta.",
        "Alguien duerme hoy en el coche, y es un coche pequeño, y es el suyo.",
        "Tenemos chatarra. De la buena. Una parte fue una tuba.",
      ],
      bedNotReady: [
        "Esperamos a que haya una habitación lista. Si ellos aguantan aquí de pie, nosotros también.",
      ],
      feverAsks: [
        "No se acerque mucho. O sí, tengo calor para dos.",
        "Es fiebre. Ya la he tenido. Hay una medicina para esto, y después no doy ninguna guerra.",
        "De camino aquí vi una ambulancia, en el bosque, más allá de la cafetería. Atascada, con las puertas abiertas. Caja blanca, cruz roja. Si por casualidad pasa por allí.",
      ],
      feverWaits: [
        "La ambulancia, en el bosque, más allá de la cafetería. Iría yo, pero míreme.",
      ],
      feverThirsts: [
        "No dejo de pensar en agua. Solo un vaso, sin nada dentro.",
      ],
      feverGets: [
        "¿Ha salido ahí fuera? ¿Por mí? Yo solo lo dije por educación.",
        "Deme una noche o dos. Volveré a estar en pie, y por una vez le pagaré yo de más.",
      ],
      feverBetter: ["Mejor. Esta mañana me he contado todos los dedos."],
      feverUp: [
        "Mire. Los dos pies, en el suelo, y porque quiero.",
        "Esto es para usted. No discuta, ya he visto lo que cuesta la sopa.",
        "Y usted sale ahí fuera, ¿verdad? Le he apuntado dónde vi algo. Yo no pienso volver a por ello.",
      ],
      feverGoes: [
        "Tienen una cama para mí, y alguien que lee en voz alta. Usted vino a verme. Eso no se me olvida.",
      ],
      hallowayAsks: [
        "¿Conoce usted al señor Halloway? Está sentado aquí mismo. Por favor, señor Halloway, no se levante.",
        "Es muy callado. Ha venido andando todo el camino, y le gustaría quedarse sentado hasta la noche.",
        "Y le gustaría un vaso de agua. Él nunca lo pediría.",
      ],
      hallowayWaits: [
        "Al señor Halloway le gustaría un vaso de agua. Dice que puede esperar a que haya.",
      ],
      onlyOneAsks: [
        "Una habitación. Y después, nadie. No puedo dormir con gente alrededor: respiran.",
        "A quienes ya están aquí, los aguantaré. He escuchado detrás de sus puertas.",
        "160 dólares, esta noche a las diez, si hasta entonces nadie más recibe habitación. Si pasa, lo oiré.",
      ],
      onlyOneWaits: [
        "Me quedo con una habitación en cuanto esté lista. Sin prisa. Y sin ruido.",
      ],
      receiptAsks: [
        "Me alojé aquí en primavera. Quisiera que me devolvieran el dinero, por favor.",
        "Había un pelo en la almohada. No era mío. Lo he traído.",
        "Son 45 dólares. O me quedo aquí y se lo cuento a la gente. Tengo la voz muy clara.",
      ],
      receiptWaits: [
        "¿No tiene 45 dólares? Puedo esperar. Llevo esperando desde la primavera.",
      ],
      noDinerAsks: [
        "¡Buenos días! Mesa para tres, por favor. Junto a la ventana, si hay.",
        "Llevamos desde el jueves caminando hacia una cafetería. Es esta, ¿verdad?",
        "Hay una mesa. Hay sillas. No nos diga que no es una cafetería.",
      ],
      noDinerWaits: [
        "¿No queda nada en la cocina? No importa. Siempre dicen eso.",
      ],
      ownAirAsks: [
        "Ah. Lo ha oído. Hace su propio aire. Todo el mundo culpa al aire, pero es la humedad.",
        "Es un ventilador, un colador y casi todos sus fusibles de repuesto. Nunca he estado mejor.",
        "Me dicen que come un poco. Podría pagarlo. ¿70 dólares, hasta las ocho?",
      ],
      voteAsks: [
        "Hemos votado. Usted no estaba. Era sobre usted.",
        "Alguien tiene que quedarse hasta las cinco. Cuando salen todos, nos sentamos a mirar la puerta, y entonces alguien empieza a cantar. Fue por unanimidad. Uno levantó las dos manos.",
        "Hemos pasado el sombrero. 20 dólares por cabeza, a las cinco, si nos da su palabra y la cumple. Hasta entonces, el sombrero se queda con nosotros.",
      ],
      walkAsks: [
        "Vienen a recogerme. En los surtidores, a las dos y diez. Está acordado.",
        "Me dicen que ya nadie sale a solas. Así que me he puesto el abrigo, y lo pregunto.",
        "Quien salga ahora podría acompañarme. No hace falta que espere conmigo. Se me da bien esperar.",
      ],
      walkWaits: ["Ya podemos irnos. Llevo así desde el martes."],
      countAsks: [
        "Chis. Nos estoy contando. Lo hago cada noche, y cada noche sale bien.",
        "Esta noche no. Esta noche sobra uno. Ya he dado dos vueltas.",
        "Si alguien contara conmigo, no tendría que llamar a las puertas. Usted, los impares.",
      ],
    },
    offers: {
      feverThirsts: {
        yes: "Llevarle un vaso. Gasta una ración de agua, y le da unas horas",
        no: "O alejarse, y guardar el agua",
      },
      bedForFuel: CAMA_POR,
      bedForFood: CAMA_POR,
      bedForMedicine: CAMA_POR,
      bedForMetal: CAMA_POR,
      noMaskAsks: {
        yes: "Dejar que pase. Parece que tiene sed",
        no: "O alejarse, y dejar que se quede fuera",
      },
      hoseCaught: {
        yes: "Dejar que lo pague",
        no: "O alejarse: lo devuelve, y mañana se marcha",
      },
      hoseFound: {
        yes: "Aceptar el dinero",
        no: "O alejarse, y no decir nada más",
      },
      hallowayAsks: {
        yes: "Llevarle un vaso. Gasta una ración de agua, y se queda el asiento hasta la noche",
        no: "O alejarse: ahí no hay nadie sentado",
      },
      onlyOneAsks: {
        yes: "Aceptar. Los 160 dólares llegan a las 22:00, salvo que alguien más haya recibido habitación",
        no: "O alejarse, y guardar las habitaciones para quien venga",
      },
      receiptAsks: {
        yes: "Devolverle sus 45 dólares",
        no: "O alejarse, y dejar que se lo cuente a todo el vestíbulo",
      },
      noDinerAsks: {
        yes: "Servirles. Gasta 3 raciones de comida, y dejan propina",
        no: "O alejarse. Comerán de lo que haya en la mesa, hasta las nueve y diez",
      },
      ownAirAsks: {
        yes: "Aceptar los 70 dólares, y dejarlo en marcha hasta las 20:00",
        no: "O alejarse, y desenchufarlo. Le molestará, y se marchará mañana",
      },
      voteAsks: {
        yes: "Darles su palabra. Alguien tiene que quedarse hasta las 17:00, y entonces pagan",
        no: "O alejarse. Le molestará a quien le ha tocado pedirlo",
      },
      walkAsks: {
        yes: "Llevarle a los surtidores en la próxima salida. Camina detrás, y paga por la compañía",
        no: "O alejarse. Irá por su cuenta, y volverá con mucha sed",
      },
      countAsks: {
        yes: "Contar también. Quédese a su lado de puerta en puerta, y nadie más se despierta. Entre dos va más rápido",
        no: "O alejarse, y mandarle a la cama. Le molestará, y se marchará mañana",
      },
    },
    notes: {
      noMaskKnocks: () => "Alguien llama a la puerta de la calle.",
      noMaskLeft: (what) =>
        `Su visita se ha marchado y ha dejado algo en el mostrador: ${what}.`,
      hoseHeard: () => "Algo gorgotea, por donde el generador.",
      hoseLess: () =>
        "En el generador hay menos que anoche. Y algo ha goteado.",
      wentOutGoes: (room) => `Habitación ${room}: sale a dar un paseo corto.`,
      wentOutMissing: (room) =>
        `Habitación ${room}: salió a dar un paseo corto, y no ha vuelto.`,
      wentOutBack: (room) =>
        `Habitación ${room}: se ha marchado. No ha dicho ni una palabra.`,
      bedsTwo: () =>
        "Han entrado dos grupos a la vez. Cada uno quiere una habitación, pero no con el otro aquí.",
      bedsGiven: (what) => `Para la casa: ${what}.`,
      bedsBothGo: () =>
        "Los dos grupos se han marchado, cada uno por su lado de la carretera.",
      pantryHeard: () => "Algo corretea por el cuarto de suministros.",
      pantryLess: () =>
        "Hay una caja de comida menos. La han abierto desde dentro.",
      pantryCaught: () =>
        "Ya está fuera, en la hierba, hecho una bola. Huele a galletas.",
      filterCoughs: () => "El depurador tose, junto al generador.",
      filterStands: () => "El depurador se ha atragantado. Está parado.",
      filterClean: () =>
        "El depurador vuelve a respirar. De ahí ha salido todo eso naranja.",
      feverComes: (room) => `Alguien tose en la habitación ${room}.`,
      feverTaken: (room) =>
        `Ha venido un coche a por la habitación ${room}, con alguien amable dentro.`,
      hallowayCame: () =>
        "Alguien en el vestíbulo quiere presentarle a un amigo. Allí solo hay una persona.",
      hallowayPaid: () =>
        "No se ha marchado nadie. Ha dejado dinero en el asiento, y da las gracias por el agua.",
      hallowayHurt: () =>
        "No se ha marchado nadie. Ha cerrado la puerta bastante fuerte.",
      hallowayTired: () =>
        "No se ha marchado nadie. Ya había esperado bastante, dice su amistad.",
      onlyOneCame: () =>
        "Ha entrado alguien, y ha pedido a todo el vestíbulo que se aleje un poco.",
      onlyOneBroken: () =>
        "Alguien más tiene habitación. No habrá 160 dólares.",
      onlyOneKept: () =>
        "Es tarde, y no ha venido nadie más. Los 160 dólares son suyos.",
      receiptCame: () =>
        "Ha entrado alguien con un recibo, y con un sobre muy pequeño.",
      receiptHeard: () => "Alguien más ha tenido que ver el pelo.",
      receiptPaid: () =>
        "Se ha marchado, con sus 45 dólares. El sobre está en el mostrador. Ahora es suyo.",
      noDinerCame: () =>
        "Han entrado tres personas, y esperan a que les den mesa.",
      noDinerFed: () =>
        "Se han marchado, y han dejado propina debajo del plato: dónde hay algo ahí fuera.",
      noDinerAte: () =>
        "Los tres se han servido. Lo que queda es un desayuno escaso.",
      noDinerLeft: () =>
        "Los tres se han marchado. Dicen que el servicio era lento.",
      ownAirRuns: () =>
        "Las luces se han puesto algo amarillas, y el generador va sin aliento.",
      ownAirPulled: () =>
        "Ya está desenchufado, y la luz vuelve a ser blanca. Alguien hace las maletas.",
      ownAirOver: () =>
        "Lo que zumbaba ahí dentro se ha parado, con un chasquido.",
      voteHeld: () =>
        "Los huéspedes han votado a mano alzada. Uno de ellos está bajando.",
      voteLost: () =>
        "Los huéspedes ya saben que nadie ha prometido nada. Consta en acta.",
      voteBroken: () =>
        "No había nadie. Los huéspedes se han quedado con su dinero, y han vuelto a votar.",
      voteKept: () =>
        "Son las cinco. Los huéspedes han votado pagar. Por poco.",
      walkCoat: () =>
        "Un huésped se ha puesto el abrigo, y va hacia la puerta de la calle.",
      walkAlone: (room) =>
        `La habitación ${room} ha salido hacia los surtidores, sin compañía.`,
      walkPaid: (room) =>
        `La habitación ${room} ha vuelto. No ha venido nadie. Será el jueves, entonces. Hay 60 dólares en el mostrador, por la compañía.`,
      walkLost: (room) =>
        `La habitación ${room} ha encontrado el camino de vuelta por su cuenta, y prefiere no hablar de ello.`,
      walkThirsty: (room) =>
        `La habitación ${room} ha vuelto. No ha venido nadie. Ha ido derecha al agua.`,
      countBegins: () =>
        "Alguien va de puerta en puerta por el pasillo, llamando. Se le oye contar.",
      countRight: () =>
        "Ahora sale bien. Se había contado dos veces. Hay 40 dólares por las molestias.",
      countWrong: () =>
        "El recuento ha terminado. Volvía a sobrar uno, y no todo el mundo ha seguido durmiendo.",
      countSent: () => "El recuento queda suspendido. Tendrá que valer así.",
    },
    missing: (room, place) =>
      `Habitación ${room}: no ha vuelto de un paseo corto${place ? `, ${place}` : ""}.`,
    reminders: {
      onlyOne: (room) =>
        `La habitación ${room} paga por ser la última: ninguna para nadie más hasta las 22:00.`,
      noDiner: () =>
        "Tres personas esperan que les sirvan. Comerán de lo que haya en la mesa.",
      ownAir: () =>
        "El generador gasta el triple. Hay algo enchufado en una de las habitaciones.",
      vote: () =>
        "Alguien tiene que quedarse hasta las 17:00. Los huéspedes pagan por ello.",
      walkAlong: (room) =>
        `La habitación ${room} irá a los surtidores con quien salga ahora.`,
    },
    filter: {
      coughs: "El depurador tose. Hay que limpiarle el filtro a mano.",
      stands: "El depurador sigue parado hasta que alguien limpie el filtro.",
    },
    fever: {
      coughs: (room) =>
        `En la habitación ${room} alguien no se levanta, y tose. Habría que ir a ver.`,
      needs: (room, place) =>
        `En la habitación ${room} alguien guarda cama con fiebre y necesita medicina.${place ? ` Hay ${place}.` : ""}`,
      isHere: (room) =>
        `En la habitación ${room} alguien guarda cama con fiebre. Aquí hay medicina: hay que llevársela.`,
      until: ({ hour, isTomorrow }) =>
        `Hay tiempo hasta las ${hour}:00 de ${isTomorrow ? "mañana" : "hoy"}.`,
    },
    does: {
      ...{ pickUp: "Cogerlo", talk: "Hablar", goOn: "Seguir", end: "Bien" },
      clean: (percent) =>
        `Mantener para limpiar el filtro${percent > 0 ? `: ${percent} %` : ""}`,
    },
    knocks: "Toc, toc.",
    counts: (number) => `… ${number} …`,
    names: NAMES,
    greets: (name) => `Usted es ${name}.`,
    sentAway: [
      "Habríamos sido unos clientes encantadores. Pregunte a cualquiera menos a ellos.",
      "Salúdelos de nuestra parte. No, mejor no.",
      "El papel de la pared tampoco nos gustaba.",
    ],
    isNamed: ["Eso no se lo he dicho a nadie.", "¿Nos conocemos?"],
  },
}

/** What they say in the old town, where there is no ambulance, but a chemist. */
const IN_OLD_TOWN: Readonly<
  Record<Locale, Partial<Record<EventLineId, readonly string[]>>>
> = {
  en: {
    feverAsks: [
      ...EVENT_WORDS.en.lines.feverAsks.slice(0, 2),
      "The chemist down the street has it on a shelf at the back. Nobody serves there any more. If you happen to be out there.",
    ],
    feverWaits: [
      "The chemist's, on a shelf at the back. I'd go myself, but look at me.",
    ],
  },
  es: {
    feverAsks: [
      ...EVENT_WORDS.es.lines.feverAsks.slice(0, 2),
      "La farmacia de esta calle la tiene en un estante, al fondo. Allí ya no atiende nadie. Por si acaso pasa por ahí.",
    ],
    feverWaits: ["La farmacia, en un estante del fondo. Iría yo, pero míreme."],
  },
}

export const eventWordsOf = (locale: Locale, map?: MapId): EventWords => {
  const words = EVENT_WORDS[locale]
  if (map !== "old") return words
  return { ...words, lines: { ...words.lines, ...IN_OLD_TOWN[locale] } }
}
