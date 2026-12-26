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
  },
  choice: {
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
  },
  choice: {
    ofCourse: "Por supuesto.",
    noGossip: "No hablamos de los huéspedes.",
  },
}
