import type { StoryWords } from "./storyWords"
import type { IdaChoiceId, IdaLineId } from "@/src/sim/stories/idaLines"

/*
 * The words of the story of Ida Thripp: see src/sim/stories/idaLines.ts.
 */

type Words = StoryWords<IdaLineId, IdaChoiceId>

export const idaEn: Words = {
  line: {
    idaArrives: ["I left something here in 1987.", "And a room, please."],
    idaHeardPhone: [
      "The phone rang all night, in 1987.",
      "I thought it was him.",
    ],
    idaHeardNothing: [
      "It was so quiet here, in 1987.",
      "I couldn't even hear the phone.",
    ],
    idaForgot: ["If I knew that, I'd have it.", "It had a handle. Or I did."],
    idaSaysWall: ["Do. It was behind something.", "Something with doors."],
    idaLeavesFirst: ["It wasn't here.", "Or I've got it on."],
    idaArrivesAgain: [
      "It's come back to me. Some of it.",
      "A room, please. While it lasts.",
    ],
    idaSawSun: ["I watched the sun come up.", "Then I lost my nerve."],
    idaSawNoSun: [
      "There was no sun on that side.",
      "I lost my nerve in the dark.",
    ],
    idaWontSay: [
      "I was going somewhere.",
      "I went home. It's nearly the same.",
    ],
    idaKnowsWall: [
      "I know this wall.",
      "I looked at it until four.",
      "It's behind the wardrobe.",
    ],
    idaLeavesAgain: ["I'll think of it at home.", "I always do."],
    idaArrivesKnowing: [
      "I know which room it was!",
      "Give me any other. I'd only stare.",
    ],
    idaKnowsRoom: ["It was room {{room}}.", "It's behind the wardrobe there."],
    idaLeavesKnowing: ["Nobody looked.", "Well. It isn't going anywhere."],
    idaAsUsual: ["Me again. It's still here.", "So am I. A room, please."],
    idaLeavesRegular: [
      "The same time in two weeks?",
      "I've nothing on until then.",
    ],
    idaHasCup: ["That's mine.", "Well, it's a cup."],
    idaHasShoe: ["That's my shoe.", "Well, it's a shoe."],
    idaHasHat: ["I've found my hat!", "It has somebody's name in it."],
    idaGivesBack: ["Is it? …So it is.", "It wasn't that, then."],
    idaKeepsIt: ["I knew it.", "It's not what I left. But still."],
    idaGetsCase: ["Oh. It's me.", "I'm all packed."],
    idaPaysPacked: [
      "I never told him, you know.",
      "Now I'll go and tell the sea.",
    ],
    idaPaysPoor: ["I counted it. Twice.", "I'll take a taxi. Home, please."],
    idaPaysLight: [
      "There was a letter in it. Wasn't there?",
      "I never could spell 'unbearable'.",
    ],
    idaAsksForBus: ["When does the next bus go?", "Anywhere with a sea."],
    idaIsReady: ["Good.", "I've been packed since 1987."],
    idaIsUnsure: ["No.", "Isn't it lovely?"],
    idaIsOff: ["I'm off, then.", "I'm only a little late."],
    caseIsShut: [
      "A small case, packed and shut.",
      "The label says I. Thripp, 1987.",
    ],
    caseStaysShut: ["It can wait for her here."],
    caseInside: ["Clothes for one.", "A letter to him. And $120."],
    caseIsShutAgain: ["It shuts as if it had never been open."],
    caseWithoutMoney: ["Nobody will ever know.", "But her."],
    caseWithoutLetter: ["Dear Harold, it began.", "This is unbareable."],
    cardFromSea: [
      "It's bigger than he said.",
      "The water's cold. I went in. Ida.",
    ],
    cardFromFurther: [
      "I missed the last bus back.",
      "I was watching it at the time. Ida.",
    ],
  },
  choice: {
    whatDidYouLeave: "What did you leave?",
    weWillLook: "We'll look for it.",
    nerveForWhat: "Nerve for what?",
    askBack: "That's not yours, Mrs. Thripp.",
    letHerKeep: "Of course it is.",
    busIsOutside: "Any minute. Out front.",
    areYouSure: "Are you sure?",
    leaveItShut: "Leave it shut.",
    openIt: "Open it.",
    shutItAgain: "Shut it again.",
    takeMoney: "Take the $120.",
    binLetter: "Throw out the letter.",
  },
}

export const idaEs: Words = {
  line: {
    idaArrives: ["Me dejé algo aquí en 1987.", "Y una habitación, por favor."],
    idaHeardPhone: [
      "El teléfono sonó toda la noche, en 1987.",
      "Creí que era él.",
    ],
    idaHeardNothing: [
      "Qué silencio había aquí, en 1987.",
      "Ni siquiera oía el teléfono.",
    ],
    idaForgot: ["Si lo supiera, lo tendría.", "Tenía un asa. O la tenía yo."],
    idaSaysWall: ["Mire, mire. Estaba detrás de algo.", "De algo con puertas."],
    idaLeavesFirst: ["No estaba aquí.", "O lo llevo puesto."],
    idaArrivesAgain: [
      "Ya me acuerdo. De una parte.",
      "Una habitación, por favor. Deprisa.",
    ],
    idaSawSun: ["Vi salir el sol.", "Y entonces me faltó valor."],
    idaSawNoSun: ["En ese lado no daba el sol.", "Me faltó valor a oscuras."],
    idaWontSay: ["Iba a alguna parte.", "Volví a casa. Es casi lo mismo."],
    idaKnowsWall: [
      "Conozco esta pared.",
      "La miré hasta las cuatro.",
      "Está detrás del armario.",
    ],
    idaLeavesAgain: ["Ya me acordaré en casa.", "Siempre me pasa."],
    idaArrivesKnowing: [
      "¡Ya sé qué habitación era!",
      "Deme otra. Me quedaría mirando.",
    ],
    idaKnowsRoom: [
      "Era la habitación {{room}}.",
      "Está allí, detrás del armario.",
    ],
    idaLeavesKnowing: [
      "No ha mirado nadie.",
      "Bueno. No se va a ir a ningún sitio.",
    ],
    idaAsUsual: [
      "Yo otra vez. Sigue aquí.",
      "Y yo también. Una habitación, por favor.",
    ],
    idaLeavesRegular: [
      "¿Dentro de dos semanas?",
      "Hasta entonces no tengo nada.",
    ],
    idaHasCup: ["Esto es mío.", "Bueno, es una taza."],
    idaHasShoe: ["Ese zapato es mío.", "Bueno, es un zapato."],
    idaHasHat: ["¡He encontrado mi sombrero!", "Lleva el nombre de alguien."],
    idaGivesBack: ["¿Sí? …Pues sí.", "Entonces no era eso."],
    idaKeepsIt: ["Lo sabía.", "No es lo que me dejé. Pero bueno."],
    idaGetsCase: ["Ah. Soy yo.", "Con la maleta hecha."],
    idaPaysPacked: [
      "Nunca se lo dije a él, ¿sabe?",
      "Ahora voy a decírselo al mar.",
    ],
    idaPaysPoor: ["Lo he contado. Dos veces.", "Tomaré un taxi. A casa."],
    idaPaysLight: [
      "Había una carta, ¿no?",
      "Nunca supe escribir 'insoportable'.",
    ],
    idaAsksForBus: [
      "¿Cuándo sale el próximo autobús?",
      "A cualquier sitio con mar.",
    ],
    idaIsReady: ["Bien.", "Tengo la maleta hecha desde 1987."],
    idaIsUnsure: ["No.", "¿Verdad que es una maravilla?"],
    idaIsOff: ["Bueno, me voy.", "Solo llego un poco tarde."],
    caseIsShut: [
      "Una maleta pequeña, hecha y cerrada.",
      "En la etiqueta: I. Thripp, 1987.",
    ],
    caseStaysShut: ["Aquí puede esperarla."],
    caseInside: ["Ropa para una.", "Una carta para él. Y 120 dólares."],
    caseIsShutAgain: ["Se cierra como si nadie la hubiera abierto."],
    caseWithoutMoney: ["No lo sabrá nunca nadie.", "Salvo ella."],
    caseWithoutLetter: ["Querido Harold, empezaba.", "Esto es insoportavle."],
    cardFromSea: [
      "Es más grande de lo que él decía.",
      "El agua, fría. Me metí. Ida.",
    ],
    cardFromFurther: [
      "Perdí el último autobús de vuelta.",
      "Lo estaba mirando. Ida.",
    ],
  },
  choice: {
    whatDidYouLeave: "¿Qué se dejó?",
    weWillLook: "Lo buscaremos.",
    nerveForWhat: "¿Valor para qué?",
    askBack: "Eso no es suyo, señora Thripp.",
    letHerKeep: "Claro que sí.",
    busIsOutside: "Enseguida. Ahí fuera.",
    areYouSure: "¿Está segura?",
    leaveItShut: "Dejarla cerrada.",
    openIt: "Abrirla.",
    shutItAgain: "Cerrarla otra vez.",
    takeMoney: "Coger los 120 dólares.",
    binLetter: "Tirar la carta.",
  },
}
