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
    carlaWantsWedding: [
      "A wedding, please. Here. At three.",
      "The same two as last time.",
      "Clean, warm, and coffee. Here's the money.",
    ],
    carlaDoesAgain: ["I do.", "I did. I do AGAIN."],
    carlaKnewIt: [
      "He dropped it LAST time too!",
      "Money back. We'll go to the town hall.",
    ],
    neilAsFriend: ["We're friends now.", "Two rooms. Near is fine."],
    carlaAsFriend: ["He carried my bag.", "Don't make a thing of it."],
    neilAsksHowSheSlept: ["How did she sleep?", "Good. I'm only asking."],
    carlaAsksHowHeSlept: ["How did he sleep?", "Don't tell him I asked."],
    carlaBringsNeil: [
      "This is Neil. A different Neil.",
      "He gets his own room.",
    ],
    neilIsNew: ["I'm Neil.", "Everybody finds that very funny."],
    carlaLeavesNeil: [
      "He never coughs. He never whistles.",
      "It's very quiet.",
    ],
    neilIsNotHim: ["She says Neil very loudly.", "I don't think she means me."],
    neilPhones: ["Neil here. The first one.", "What's he like? The new one?"],
    neilHearsTaller: ["Everybody is.", "It's the coat."],
    neilHearsAlike: ["Poor man."],
    neilMightAsk: ["I'd have to phone her.", "…I might phone her."],
    photoOfTwo: [
      "The same two. The same cake.",
      "On the back: near each other, please.",
    ],
    cardFromTownHall: ["It took four minutes.", "He cried for three. Carla."],
    cardOfTwoTables: [
      "Same hotel. Two tables.",
      "He passed me the salt. Carla.",
    ],
    cardOfOtherCarla: [
      "I've met somebody. She's called Carla.",
      "A different Carla. Neil.",
    ],
  },
  choice: {
    heIsTaller: "Taller.",
    justLikeYou: "Just like you.",
    askHerYourself: "You could ask her.",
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
    carlaWantsWedding: [
      "Una boda, por favor. Aquí. A las tres.",
      "Los mismos dos de la otra vez.",
      "Limpio, caliente y con café. Aquí tiene.",
    ],
    carlaDoesAgain: ["Sí, quiero.", "Quise. Y quiero OTRA VEZ."],
    carlaKnewIt: [
      "¡La otra vez TAMBIÉN se le cayó!",
      "Devuélvanoslo. Iremos al ayuntamiento.",
    ],
    neilAsFriend: ["Ahora somos amigos.", "Dos habitaciones. Cerca está bien."],
    carlaAsFriend: ["Me ha llevado la maleta.", "No le dé importancia."],
    neilAsksHowSheSlept: ["¿Cómo ha dormido ella?", "Bien. Yo solo pregunto."],
    carlaAsksHowHeSlept: [
      "¿Cómo ha dormido él?",
      "No le diga que he preguntado.",
    ],
    carlaBringsNeil: [
      "Este es Neil. Otro Neil.",
      "Él tiene habitación aparte.",
    ],
    neilIsNew: ["Soy Neil.", "A todos les hace mucha gracia."],
    carlaLeavesNeil: ["Ni tose ni silba.", "Hay mucho silencio."],
    neilIsNotHim: ["Dice Neil muy alto.", "Creo que no se refiere a mí."],
    neilPhones: ["Aquí Neil. El primero.", "¿Cómo es él? ¿El nuevo?"],
    neilHearsTaller: ["Como todo el mundo.", "Es por el abrigo."],
    neilHearsAlike: ["Pobre hombre."],
    neilMightAsk: ["Tendría que llamarla.", "…Igual la llamo."],
    photoOfTwo: [
      "Los mismos dos. La misma tarta.",
      "Detrás pone: cerca uno de otro, por favor.",
    ],
    cardFromTownHall: ["Duró cuatro minutos.", "Lloró durante tres. Carla."],
    cardOfTwoTables: ["El mismo hotel. Dos mesas.", "Me pasó la sal. Carla."],
    cardOfOtherCarla: [
      "He conocido a alguien. Se llama Carla.",
      "Otra Carla. Neil.",
    ],
  },
  choice: {
    heIsTaller: "Más alto.",
    justLikeYou: "Igual que usted.",
    askHerYourself: "Podría preguntárselo a ella.",
    heAskedForRoom: "Pidió la habitación de usted.",
    notForMeToSay: "No me toca a mí decirlo.",
    heLookedWell: "Tenía buen aspecto.",
  },
}
