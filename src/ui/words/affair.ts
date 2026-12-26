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
  },
  choice: {
    ofCourse: "Por supuesto.",
    noGossip: "No hablamos de los huéspedes.",
  },
}
