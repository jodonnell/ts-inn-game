import type { StoryWords } from "./storyWords"
import type {
  AffairChoiceId,
  AffairLineId,
} from "@/src/sim/stories/affairLines"

/*
 * The words of the affair: see src/sim/stories/affairLines.ts.
 */

type Words = StoryWords<AffairLineId, AffairChoiceId>

export const affairEn: Words = {
  line: {
    smithArrives: [
      "Smith. John Smith.",
      "S, M… the usual way.",
      "One night. A quiet room.",
    ],
    smithAsks: ["I was never here.", "Is breakfast included?"],
    smithPays: ["Here's twenty.", "For your bad memory."],
    smithSighs: ["That will have to do."],
    smithLeaves: ["Smith was very happy here."],
    biancaArrives: ["Mr. Smith, please.", "I'm his consultant."],
    biancaLeaves: ["He cried.", "It's extra."],
    biancaNoShow: ["Nobody there? Fine.", "I bill for that too."],
    itsABrochure: ["It's a brochure!", "For a conservatory!"],
    smithGetsEarring: [
      "That's mine.",
      "I wear it at weekends.",
      "Here's ten. We never spoke.",
    ],
    helenPhones: [
      "Good evening. Helen Pell.",
      "I'm looking for my husband.",
      "Tall. Sorry for himself. Is he there?",
    ],
    helenBelieves: ["No. Of course not. Good night."],
    helenUnderstands: ["I see.", "You've been very discreet. Thank you."],
    helenIsTold: ["Thank you.", "I'll come and see for myself."],
    jonesArrives: ["Jones. We've never met.", "The same room?"],
    helenArrives: ["A quiet weekend. Just me.", "Do you have a room?"],
    helenArrivesKnowing: ["Helen Pell. We've spoken.", "I'd like a room."],
    helenSits: ["Don't mind me.", "I'm only watching the door."],
    helenDoubts: ["There has. Twenty-six years of it."],
    helenGivesUp: ["You were mistaken, then.", "How nice. Or how sad."],
    biancaIsBack: ["Mr. Jones, please.", "Same consultant."],
    biancaGoesUp: ["I know the way."],
    biancaWaits: ["I bill for waiting, sweetheart."],
    biancaAgain: ["That's an hour.", "Is he decent?"],
    biancaGoesHome: ["That's an evening.", "I'll send him the bill."],
  },
  choice: {
    mustBeMistake: "There's been a mistake.",
    goRightUp: "He's in his room.",
    pleaseWait: "Could you wait outside for a bit?",
    nobodyByThatName: "Nobody by that name.",
    heWasHere: "He was here.",
    ofCourse: "Of course.",
    noGossip: "We don't discuss guests.",
  },
}

export const affairEs: Words = {
  line: {
    smithArrives: [
      "Smith. John Smith.",
      "S, M… como siempre.",
      "Una noche. Algo tranquilo.",
    ],
    smithAsks: ["Yo nunca estuve aquí.", "¿El desayuno va incluido?"],
    smithPays: ["Tome, veinte.", "Por su mala memoria."],
    smithSighs: ["Tendrá que bastar."],
    smithLeaves: ["Smith ha sido muy feliz aquí."],
    biancaArrives: ["El señor Smith, por favor.", "Soy su consultora."],
    biancaLeaves: ["Ha llorado.", "Eso se cobra aparte."],
    biancaNoShow: ["¿No está? Muy bien.", "Eso también lo cobro."],
    itsABrochure: ["¡Es un folleto!", "¡De un invernadero!"],
    smithGetsEarring: [
      "Es mío.",
      "Me lo pongo los fines de semana.",
      "Tome, diez. No hemos hablado.",
    ],
    helenPhones: [
      "Buenas tardes. Helen Pell.",
      "Busco a mi marido.",
      "Alto. Se da mucha pena. ¿Está ahí?",
    ],
    helenBelieves: ["No. Claro que no. Buenas noches."],
    helenUnderstands: ["Ya veo.", "Qué discreción la suya. Gracias."],
    helenIsTold: ["Gracias.", "Iré a verlo yo misma."],
    jonesArrives: ["Jones. No nos conocemos.", "¿La misma habitación?"],
    helenArrives: [
      "Un fin de semana tranquilo. Yo sola.",
      "¿Le queda una habitación?",
    ],
    helenArrivesKnowing: [
      "Helen Pell. Ya hemos hablado.",
      "Quisiera una habitación.",
    ],
    helenSits: ["No se preocupe por mí.", "Solo vigilo la puerta."],
    helenDoubts: ["Sí. Veintiséis años de error."],
    helenGivesUp: ["Entonces se equivocó usted.", "Qué bien. O qué pena."],
    biancaIsBack: ["El señor Jones, por favor.", "La misma consultora."],
    biancaGoesUp: ["Conozco el camino."],
    biancaWaits: ["La espera la cobro, cielo."],
    biancaAgain: ["Ya va una hora.", "¿Está presentable?"],
    biancaGoesHome: ["Ya va una tarde entera.", "Le mandaré la factura."],
  },
  choice: {
    mustBeMistake: "Ha habido un error.",
    goRightUp: "Está en su habitación.",
    pleaseWait: "¿Podría esperar fuera un rato?",
    nobodyByThatName: "No hay nadie con ese nombre.",
    heWasHere: "Estuvo aquí.",
    ofCourse: "Por supuesto.",
    noGossip: "No hablamos de los huéspedes.",
  },
}
