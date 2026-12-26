import type { StoryWords } from "./storyWords"
import type { DotChoiceId, DotLineId } from "@/src/sim/stories/dotLines"

/*
 * The words of What is said by Dot Marsh: see src/sim/stories/dotLines.ts.
 */

type Words = StoryWords<DotLineId, DotChoiceId>

export const dotEn: Words = {
  line: {
    dotAsksOfHat: [
      "I've driven half your guests.",
      "The better half. I'm Dot. Taxi.",
      "Who was the one with the hat?",
    ],
    dotAsksOfOther: [
      "Dot. Taxi. I've driven half your guests.",
      "The one who hummed all the way here.",
      "Is that one all right?",
    ],
    dotIsTold: ["Is that so.", "It won't go any further.", "Than the station."],
    dotRespectsThat: ["Good for you.", "I do. All day."],
    dotIsQuiet: ["Quiet out there.", "Nobody's running away from anybody."],
    dotIsBroke: [
      "She's not broken. She's thinking.",
      "It's $80 for her to stop.",
    ],
    dotIsBrokeLyle: [
      "She's not broken. She's thinking.",
      "It's $80. Or a man with a wrench.",
    ],
    dotIsBrokePoor: [
      "She's not broken. She's thinking.",
      "$80. I can see that you haven't.",
    ],
    dotIsBrokePoorLyle: [
      "She's not broken. She's thinking.",
      "You've no money. You've got a Lyle.",
    ],
    dotGetsMoney: ["You'll have it back.", "I know where you live."],
    dotGetsLyle: ["He's talking to her already.", "That'll take him all day."],
    dotWalks: ["Then I'll push.", "See you in a week."],
    dotPaysMoney: [
      "Your $80. And one who was going elsewhere.",
      "I took the long way until they gave up.",
    ],
    dotPaysInKind: [
      "This one had booked elsewhere.",
      "I took a wrong turn. For Lyle.",
    ],
    dotBringsOther: [
      "I've brought you one.",
      "Six inns said no. I thought of you.",
    ],
    fareArrives: [
      "This isn't the Grand Hotel.",
      "She said that it was better. A room?",
    ],
    fareLeaves: ["It wasn't better.", "It was all right, though."],
    otherArrives: [
      "What do you mean, 'yes'?",
      "Nobody ever says yes. One room.",
    ],
    otherLeaves: [
      "Six inns threw me out.",
      "Yours is the first that I'm leaving.",
    ],
    dotArrives: [
      "Forty years I've dropped people off here.",
      "I've sold her. One night, please.",
    ],
    dotAsksPrice: ["So THAT's where they all go.", "What do I owe you for it?"],
    dotIsTouched: [
      "Nobody has ever driven ME anywhere.",
      "…I've something in my eye. The road.",
    ],
    dotPaysUsual: ["Fair enough.", "I never gave anybody a free mile."],
    dotLeaves: ["So that's what's behind the door. Huh.", "It was nice."],
    dotLeavesFree: [
      "So that's what's behind the door. Huh.",
      "My niece drives now. I've told her.",
    ],
    taxiSign: [
      "TAXI. It still lights up if one hits it.",
      "On the back: not for hire. Dot.",
    ],
    hintsHat: ["Tall fellow, hat over his face.", "Tipped me not to know him."],
    hintsCall: ["A lady rang me. Asked about a hat.", "She'll ring you next."],
    hintsBothPells: [
      "The hat's booked me again.",
      "So has a lady. Same day. Same place.",
    ],
    hintsBrown: ["The hat's got another name now.", "I just call him 'sir'."],
    hintsAlibi: ["The hat asked me about conferences.", "On glass."],
    hintsPell: ["The hat's off.", "He had four bags and no address."],
    hintsBusiness: [
      "Mrs. Pell has booked me. In her own name.",
      "She tips better than he did.",
    ],
    hintsSuitcases: [
      "There's a man asleep at the station.",
      "He has no hat on. I hardly knew him.",
    ],
    hintsCarKeys: [
      "Mrs. Pell asked what a taxi costs.",
      "One way. She's getting her car back.",
    ],
    hintsOstranders: [
      "I've a couple booked. Two addresses.",
      "They want to share. Not the back seat.",
    ],
    hintsNeil: [
      "One Neil booked, with a cough.",
      "He asked if I'd driven his wife. Which wife?",
    ],
    hintsCarla: [
      "A Carla wants a ride for one.",
      "She paid for two, out of habit.",
    ],
    hintsBothAgain: [
      "Neil wants a taxi. So does Carla.",
      "Neither's to know. I've got one taxi.",
    ],
    hintsWedding: [
      "Bought a hat myself. For a wedding.",
      "The same two. It's the same hat.",
    ],
    hintsFriends: [
      "Neil and Carla shared the back seat.",
      "With a bag between them. A small one.",
    ],
    hintsStrangers: ["Carla's booked with a Neil.", "It isn't Neil."],
    hintsJoan: ["Sally's asked me what spiders eat.", "She's fond of one."],
    hintsGrandmother: [
      "Lyle isn't whistling.",
      "He whistled at his own trial.",
    ],
    hintsCasserole: ["Sally bought beef for ten.", "Or for one. With a grief."],
    hintsOffer: [
      "Somebody asked me what Lyle earns.",
      "I laughed. They wrote it down.",
    ],
    hintsStays: [
      "Those two out back. Sally and Lyle.",
      "It takes them long to smoke one.",
    ],
    hintsLeaves: [
      "Lyle asked for a ride to the station.",
      "With his tools. He never takes his tools.",
    ],
    hintsIda: ["Two coats, that one.", "Asked me if it was 1987."],
    hintsIdaAgain: [
      "The two coats is coming back.",
      "She has my map. And my sandwich.",
    ],
    hintsIdaKnows: [
      "The two coats remembers everything now.",
      "But not that she'd paid me.",
    ],
    hintsBank: [
      "I'm fetching somebody from the bank.",
      "She corrected my receipt.",
    ],
    hintsLetter: [
      "The bank's booked me for its director.",
      "Didn't say when. Read your mail.",
    ],
    hintsCrewe: [
      "I drove a Mr. Crewe past here.",
      "He counted your windows. Twice.",
    ],
    hintsNovel: [
      "The bank lady has bought a typewriter.",
      "It had its own seat.",
    ],
    hintsDot: ["I'll be in again.", "You've a good desk for leaning on."],
    hintsNoise: [
      "Do you hear that? Out front?",
      "Nor do I. That's what worries me.",
    ],
    hintsPaysBack: ["I haven't forgotten, you know.", "I never forget a fare."],
    hintsLastRide: ["I've been adding up my miles.", "It comes to enough."],
  },
  choice: {
    tellDot: "Well, between us…",
    noGuestTalk: "Our guests are nobody's business.",
    lendMoney: "Here's $80.",
    lyleCanLook: "Lyle can look at it.",
    noTaxiHelp: "We can't help you.",
    onTheHouse: "It's on the house.",
    usualPrice: "The usual.",
  },
}

export const dotEs: Words = {
  line: {
    dotAsksOfHat: [
      "He traído a la mitad de sus huéspedes.",
      "La mitad buena. Soy Dot. La del taxi.",
      "¿Quién era el del sombrero?",
    ],
    dotAsksOfOther: [
      "Dot. Taxi. He traído a media posada.",
      "Quien vino tarareando todo el camino.",
      "¿Está bien de lo suyo?",
    ],
    dotIsTold: ["No me diga.", "De aquí no sale.", "De aquí a la estación."],
    dotRespectsThat: ["Bien hecho.", "Yo sí. Todo el día."],
    dotIsQuiet: ["Está todo muy tranquilo.", "Nadie huye de nadie."],
    dotIsBroke: [
      "No está averiado. Está pensando.",
      "Son 80 dólares para que pare.",
    ],
    dotIsBrokeLyle: [
      "No está averiado. Está pensando.",
      "80 dólares. O alguien con una llave inglesa.",
    ],
    dotIsBrokePoor: [
      "No está averiado. Está pensando.",
      "Son 80 dólares. Ya veo que no los tiene.",
    ],
    dotIsBrokePoorLyle: [
      "No está averiado. Está pensando.",
      "Dinero no tiene. Pero tiene un Lyle.",
    ],
    dotGetsMoney: ["Se lo devolveré.", "Sé dónde vive."],
    dotGetsLyle: ["Ya está hablando con él.", "Eso le llevará el día entero."],
    dotWalks: ["Pues a empujar.", "Hasta dentro de una semana."],
    dotPaysMoney: [
      "Sus 80 dólares. Y uno que iba a otro sitio.",
      "Di vueltas hasta que se rindió.",
    ],
    dotPaysInKind: [
      "Traigo a alguien que iba a otro sitio.",
      "Me equivoqué de calle. Por Lyle.",
    ],
    dotBringsOther: [
      "Le traigo a alguien.",
      "Seis posadas dijeron que no. Y pensé: aquí.",
    ],
    fareArrives: [
      "Esto no es el Gran Hotel.",
      "Ella dijo que era mejor. ¿Una habitación?",
    ],
    fareLeaves: ["Mejor no era.", "Pero no ha estado mal."],
    otherArrives: [
      "¿Cómo que 'sí'?",
      "Nadie dice nunca que sí. Una habitación.",
    ],
    otherLeaves: [
      "Seis posadas me han echado.",
      "De la suya soy yo quien se va.",
    ],
    dotArrives: [
      "Cuarenta años trayendo gente aquí.",
      "Lo he vendido. Una noche, por favor.",
    ],
    dotAsksPrice: ["Así que es AQUÍ donde se meten todos.", "¿Qué le debo?"],
    dotIsTouched: [
      "A MÍ nunca me ha llevado nadie.",
      "…Se me ha metido algo en el ojo. El camino.",
    ],
    dotPaysUsual: ["Me parece justo.", "Yo nunca regalé un kilómetro."],
    dotLeaves: ["Conque esto es lo que hay tras la puerta.", "Ha estado bien."],
    dotLeavesFree: [
      "Conque esto había tras la puerta. Vaya.",
      "Ahora conduce mi sobrina. Ya le he dicho.",
    ],
    taxiSign: [
      "TAXI. Aún se enciende con un golpe.",
      "Detrás pone: libre no, jubilada. Dot.",
    ],
    hintsHat: [
      "Un tipo alto, con el sombrero calado.",
      "Me dio propina por no conocerlo.",
    ],
    hintsCall: [
      "Me llamó una señora, por un sombrero.",
      "Ahora los llamará a ustedes.",
    ],
    hintsBothPells: [
      "El del sombrero ha vuelto a reservarme.",
      "Y una señora. Mismo día. Mismo sitio.",
    ],
    hintsBrown: [
      "El del sombrero ya se llama otra cosa.",
      "Yo le digo 'caballero' y ya está.",
    ],
    hintsAlibi: ["El del sombrero me habló de un congreso.", "Sobre vidrio."],
    hintsPell: [
      "Ya no lleva sombrero.",
      "Llevaba cuatro maletas y ninguna dirección.",
    ],
    hintsBusiness: [
      "La señora Pell ha reservado. Con su nombre.",
      "Da más propina que él.",
    ],
    hintsSuitcases: [
      "Hay un hombre dormido en la estación.",
      "Sin sombrero. Casi no lo reconozco.",
    ],
    hintsCarKeys: [
      "La señora Pell preguntó por un viaje.",
      "Solo de ida. Va a recuperar su coche.",
    ],
    hintsOstranders: [
      "Tengo una pareja. Dos direcciones.",
      "Quieren compartir. El asiento no.",
    ],
    hintsNeil: ["Un tal Neil, con tos.", "¿Que si llevé a su mujer? ¿A cuál?"],
    hintsCarla: [
      "Una tal Carla quiere un viaje para una.",
      "Pagó por dos, por costumbre.",
    ],
    hintsBothAgain: [
      "Neil quiere un taxi. Carla también.",
      "Que no se enteren. Taxi solo hay uno.",
    ],
    hintsWedding: [
      "Me he comprado un sombrero. Hay boda.",
      "Los mismos dos. El mismo sombrero.",
    ],
    hintsFriends: [
      "Neil y Carla compartieron asiento.",
      "Con una bolsa en medio. Pequeña.",
    ],
    hintsStrangers: ["Carla ha reservado con un Neil.", "No es Neil."],
    hintsJoan: [
      "Sally me preguntó qué comen las arañas.",
      "Le tiene cariño a una.",
    ],
    hintsGrandmother: ["Lyle no silba.", "Y silbó hasta en su juicio."],
    hintsCasserole: [
      "Sally compró carne para diez.",
      "O para uno. Con una pena.",
    ],
    hintsOffer: ["Me preguntaron cuánto gana Lyle.", "Me reí. Lo apuntaron."],
    hintsStays: [
      "Esos dos, ahí atrás. Sally y Lyle.",
      "Cuánto les dura un cigarrillo.",
    ],
    hintsLeaves: [
      "Lyle me pidió que lo lleve a la estación.",
      "Con las herramientas. Nunca se las lleva.",
    ],
    hintsIda: ["Dos abrigos, la señora.", "Me preguntó si era 1987."],
    hintsIdaAgain: [
      "Vuelve la de los dos abrigos.",
      "Tiene mi mapa. Y mi bocadillo.",
    ],
    hintsIdaKnows: [
      "La de los abrigos ya se acuerda de todo.",
      "Menos de que ya me había pagado.",
    ],
    hintsBank: ["Voy a recoger a alguien del banco.", "Me corrigió el recibo."],
    hintsLetter: [
      "El banco me reservó para su director.",
      "No dijo cuándo. Lea el correo.",
    ],
    hintsCrewe: [
      "Pasé por aquí con un tal Crewe.",
      "Contó sus ventanas. Dos veces.",
    ],
    hintsNovel: [
      "La del banco compró una máquina de escribir.",
      "Viajó en su propio asiento.",
    ],
    hintsDot: ["Ya volveré.", "Este mostrador es bueno para apoyarse."],
    hintsNoise: [
      "¿Oye eso? ¿Ahí fuera?",
      "Yo tampoco. Eso es lo que me preocupa.",
    ],
    hintsPaysBack: ["No me he olvidado, ¿sabe?", "Nunca olvido una carrera."],
    hintsLastRide: ["He sumado mis kilómetros.", "Ya son bastantes."],
  },
  choice: {
    tellDot: "Pues, entre nosotros…",
    noGuestTalk: "De los huéspedes no hablamos.",
    lendMoney: "Tenga 80 dólares.",
    lyleCanLook: "Lyle puede echarle un vistazo.",
    noTaxiHelp: "No podemos ayudarla.",
    onTheHouse: "Invita la casa.",
    usualPrice: "Lo de siempre.",
  },
}
