import type { StoryWords } from "./storyWords"
import type {
  OstrandersChoiceId,
  OstrandersLineId,
} from "@/src/sim/stories/ostrandersLines"

/*
 * The words of the story of the Ostranders: see src/sim/stories/ostrandersLines.ts.
 */

type Words = StoryWords<OstrandersLineId, OstrandersChoiceId>

export const ostrandersEn: Words = {
  line: {
    neilIsBack: ["Her old room, please.", "For the light. At night."],
    neilRemembers: [
      "She left my umbrella here.",
      "In HER wardrobe, if I know her.",
    ],
    neilGetsUmbrella: ["She kept it dry. An umbrella.", "She kept it DRY."],
    neilLeavesAlone: ["Very good light.", "Don't tell her I said so."],
    carlaIsBack: ["A room for one.", "I'm getting used to saying it."],
    carlaAsks: ["Has HE been here?", "I'm only asking. Loudly."],
    carlaHears: ["MY room?", "…Did he sleep on my side?"],
    carlaGuesses: ["So he has."],
    carlaIsAnnoyed: ["He would.", "He does it to annoy me."],
    carlaTakesUmbrella: ["That's his umbrella.", "…I'll look after it."],
    carlaLeavesAlone: ["I slept on one side only.", "Out of habit."],
    neilComesAgain: ["Far away from her, please.", "…How far is that?"],
    carlaComesAgain: [
      "HE is here? What a coincidence.",
      "Far from him. In steps, please.",
    ],
    neilAsksIfAsleep: ["Are you asleep?"],
    carlaSaysYes: ["Yes."],
    neilIsToo: ["Me too."],
    carlaMissesSnoring: ["You've stopped snoring.", "I don't care for it."],
    neilOnWall: ["It's a thin wall."],
    carlaOnWall: ["It could be thinner."],
    neilLeavesNear: ["We hardly slept.", "It was lovely. Don't print that."],
    carlaLeavesNear: ["He talks in his sleep.", "I answered."],
    neilLeavesFar: ["I slept very well.", "It was awful."],
    carlaLeavesFar: ["Not a sound from him all night.", "Is he ill?"],
  },
  choice: {
    heAskedForRoom: "He asked for your room.",
    notForMeToSay: "That's not for me to say.",
    heLookedWell: "He looked well.",
  },
}

export const ostrandersEs: Words = {
  line: {
    neilIsBack: ["La habitación de ella, por favor.", "Por la luz. De noche."],
    neilRemembers: [
      "Dejó aquí mi paraguas.",
      "En el armario de ELLA, si la conozco.",
    ],
    neilGetsUmbrella: ["Lo guardó seco. Un paraguas.", "Lo guardó SECO."],
    neilLeavesAlone: ["Muy buena luz.", "No le diga que lo he dicho."],
    carlaIsBack: [
      "Una habitación para una.",
      "Ya me voy acostumbrando a decirlo.",
    ],
    carlaAsks: ["¿Ha estado ÉL aquí?", "Solo pregunto. En voz alta."],
    carlaHears: ["¿MI habitación?", "…¿Durmió en mi lado?"],
    carlaGuesses: ["O sea que sí."],
    carlaIsAnnoyed: ["Cómo no.", "Lo hace para fastidiarme."],
    carlaTakesUmbrella: ["Ese es su paraguas.", "…Ya se lo cuido yo."],
    carlaLeavesAlone: ["Dormí solo en un lado.", "Por costumbre."],
    neilComesAgain: ["Lejos de ella, por favor.", "…¿Cuánto es eso?"],
    carlaComesAgain: [
      "¿ÉL está aquí? Qué casualidad.",
      "Lejos de él. Dígamelo en pasos.",
    ],
    neilAsksIfAsleep: ["¿Estás dormida?"],
    carlaSaysYes: ["Sí."],
    neilIsToo: ["Yo también."],
    carlaMissesSnoring: ["Ya no roncas.", "No me gusta nada."],
    neilOnWall: ["Qué pared más fina."],
    carlaOnWall: ["Podría ser más fina."],
    neilLeavesNear: [
      "Casi no hemos dormido.",
      "Fue precioso. No lo ponga por escrito.",
    ],
    carlaLeavesNear: ["Habla dormido.", "Yo le contesté."],
    neilLeavesFar: ["He dormido muy bien.", "Ha sido horrible."],
    carlaLeavesFar: ["Ni un ruido suyo en toda la noche.", "¿Estará enfermo?"],
  },
  choice: {
    heAskedForRoom: "Pidió la habitación de usted.",
    notForMeToSay: "No me toca a mí decirlo.",
    heLookedWell: "Tenía buen aspecto.",
  },
}
