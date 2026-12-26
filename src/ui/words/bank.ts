import type { StoryWords } from "./storyWords"
import type { BankChoiceId, BankLineId } from "@/src/sim/stories/bankLines"

/*
 * The words of the story of the bank: see src/sim/stories/bankLines.ts.
 */

type Words = StoryWords<BankLineId, BankChoiceId>

export const bankEn: Words = {
  line: {
    prudenceArrives: [
      "I'm from the bank. We've written.",
      "One night, please. I'm here to see for whom.",
    ],
    prudenceIsHurt: [
      "You've never had a letter? Not ONE?",
      "'We have financed chicken coops.'",
      "There. Now you have.",
    ],
    prudenceReadsFirst: [
      "I wrote it. 'It happens to the best of inns.'",
      "I didn't mean it. Could one tell?",
    ],
    prudenceReadsSecond: [
      "I've a new one here.",
      "'Your sheets are a rumor.'",
      "Is that too much?",
    ],
    prudenceReadsCoops: ["You remember the chicken coops?", "That was me."],
    prudenceSoftens: [
      "It HURT?",
      "…Nobody ever told me that anybody reads them.",
    ],
    prudenceSharpens: ["Mild.", "…Give me until the next one."],
    prudenceBlooms: [
      "Nineteen years at the bank.",
      "You're the first who has said a word.",
      "I cut a whole page on the hens, you know.",
    ],
    prudenceLeaves: [
      "I'd thought that you'd be worse.",
      "I'll have to rewrite you.",
    ],
    creweComes: ["Crewe. The bank.", "I count. Don't mind me."],
    creweWaits: ["I'm not asking anything yet.", "I ask at seven."],
    creweAsks: [
      "Your file is lost.",
      "Files don't get lost. People lose them.",
      "Who?",
    ],
    creweAsksOwed: [
      "Your file is lost. Your debt isn't.",
      "Files don't get lost. People lose them.",
      "Who?",
    ],
    creweBelieves: [
      "Then a third of it can't be proven.",
      "How very annoying.",
    ],
    crewePays: [
      "Tull? She writes to people?",
      "Here's $200. We'll buy a printer.",
    ],
    creweSeesBooks: [
      "Paid. All of it.",
      "…Is something wrong with you?",
      "Whoever writes to you should go far.",
    ],
    creweSeesHole: [
      "I can see through this one.",
      "It's where the money should be.",
    ],
    creweIsDisgusted: [
      "I had a question about a file.",
      "Then I saw your floors.",
      "Go on as you are. I've washed my hands.",
    ],
    prudenceMovesIn: [
      "A room for a week. I've left the bank.",
      "Chapter one. A dreadful little inn.",
      "No offense.",
    ],
    prudenceIsStuck: [
      "Somebody has to die in chapter four.",
      "Whom would you miss least?",
    ],
    prudenceDidThat: ["He's dead already. Twice.", "I enjoyed it so much."],
    prudenceSuspects: ["That's what they all say.", "In chapter five."],
    prudenceIsDone: [
      "It's finished. The inn burns down.",
      "I was very happy here.",
    ],
  },
  choice: {
    itHurt: "It hurt.",
    tooMild: "It's too mild.",
    coopsWereGood: "The chicken coops were good.",
    readsLikeNovel: "I'd read a whole book of it.",
    coverForHer: "What file? There never was one.",
    nameHer: "Prudence Tull.",
    showBooks: "Here are our books.",
    theDirector: "The director of the bank.",
    nobodyHere: "Nobody here.",
  },
}

export const bankEs: Words = {
  line: {
    prudenceArrives: [
      "Vengo del banco. Les hemos escrito.",
      "Una noche, por favor. Quiero ver a quiénes.",
    ],
    prudenceIsHurt: [
      "¿Nunca les ha llegado una carta? ¿NINGUNA?",
      "'Hemos financiado gallineros.'",
      "Ya está. Ahora sí.",
    ],
    prudenceReadsFirst: [
      "La escribí yo. 'Le pasa a la mejor.'",
      "No iba en serio. ¿Se notaba?",
    ],
    prudenceReadsSecond: [
      "Tengo aquí una nueva.",
      "'Sus sábanas son un rumor.'",
      "¿Es demasiado?",
    ],
    prudenceReadsCoops: ["¿Se acuerda de los gallineros?", "Eran míos."],
    prudenceSoftens: ["¿DOLIÓ?", "…Nadie me había dicho que alguien las lee."],
    prudenceSharpens: ["Floja.", "…Espere a la próxima."],
    prudenceBlooms: [
      "Diecinueve años en el banco.",
      "Es la primera persona que me dice algo.",
      "Quité una página entera sobre las gallinas.",
    ],
    prudenceLeaves: [
      "Creía que serían peores.",
      "Voy a tener que reescribirlos.",
    ],
    creweComes: ["Crewe. El banco.", "Yo cuento. Ustedes, como si nada."],
    creweWaits: ["Todavía no pregunto nada.", "Pregunto a las siete."],
    creweAsks: [
      "Su expediente se ha perdido.",
      "Los papeles no se pierden. Los pierden.",
      "¿Quién?",
    ],
    creweAsksOwed: [
      "Se ha perdido su expediente. Su deuda, no.",
      "Los papeles no se pierden. Los pierden.",
      "¿Quién?",
    ],
    creweBelieves: [
      "Entonces, un tercio no se puede demostrar.",
      "Qué fastidio.",
    ],
    crewePays: [
      "¿Tull? ¿Les escribe a los clientes?",
      "Tome 200 dólares. Compraremos una impresora.",
    ],
    creweSeesBooks: [
      "Pagado. Todo.",
      "…¿Les pasa algo?",
      "Quien les escriba a ustedes llegará lejos.",
    ],
    creweSeesHole: [
      "Por aquí se ve el otro lado.",
      "Es donde tendría que estar el dinero.",
    ],
    creweIsDisgusted: [
      "Tenía una pregunta sobre un expediente.",
      "Y entonces vi sus suelos.",
      "Sigan así. Yo me he lavado las manos.",
    ],
    prudenceMovesIn: [
      "Una habitación, una semana. Dejé el banco.",
      "Capítulo uno. Una posada espantosa.",
      "Sin ofender.",
    ],
    prudenceIsStuck: [
      "En el capítulo cuatro muere alguien.",
      "¿A quién echaría menos de menos?",
    ],
    prudenceDidThat: ["Ya ha muerto. Dos veces.", "Es que lo disfruté mucho."],
    prudenceSuspects: ["Eso dicen todos.", "En el capítulo cinco."],
    prudenceIsDone: [
      "Ya está acabada. La posada se quema.",
      "He sido muy feliz aquí.",
    ],
  },
  choice: {
    itHurt: "Dolió.",
    tooMild: "Es demasiado suave.",
    coopsWereGood: "Lo de los gallineros era bueno.",
    readsLikeNovel: "Me leería un libro entero.",
    coverForHer: "¿Qué expediente? Nunca hubo ninguno.",
    nameHer: "Fue Prudence Tull.",
    showBooks: "Aquí tiene nuestras cuentas.",
    theDirector: "Al director del banco.",
    nobodyHere: "A nadie de aquí.",
  },
}
