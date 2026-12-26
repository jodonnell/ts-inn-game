import type { LetterId } from "@/src/sim/stories/letters"
import type { Letter } from "./language"

/*
 * All that the bank writes: see src/sim/stories/letters.ts. The longer a sentence, the better.
 */

type Letters = Readonly<Record<LetterId, Letter>>

export const bankLettersEn: Letters = {
  plain1: {
    text: "We hear that you can't pay us all of it tonight. It happens to the best of inns. Kindly send the rest tomorrow.",
    signed: "Warm regards, the bank",
  },
  plain2: {
    text: "Short again. We took yesterday for a slip, and now suspect that it was a habit. Do find our money.",
    signed: "Regards, the bank",
  },
  plain3: {
    text: "We have financed chicken coops with better managers and cleaner sheets. Your inn is a dump, and so is your bookkeeping. Pay up.",
    signed: "No regards, the bank",
  },
  gentle1: {
    text: "A little of it is missing tonight. Please don't lie awake over that, as one of us already does.",
    signed: "Softly, the bank",
  },
  gentle2: {
    text: "It is short again, and we are sure that you feel it too. Take your time, but do be done with it by tomorrow.",
    signed: "With understanding, the bank",
  },
  gentle3: {
    text: "Something about poultry stood here, and we have crossed it out. You are doing your best, and that is what worries us.",
    signed: "In sympathy, the bank",
  },
  cruel1: {
    text: "Your sheets are a rumor, your carpets are evidence, and your payment is a joke. Send the rest tomorrow, and wash your hands first.",
    signed: "Without warmth, the bank",
  },
  cruel2: {
    text: "We showed your books to our auditor, who has since moved in with his mother. He sleeps with the light on. Pay us.",
    signed: "Disgusted, the bank",
  },
  cruel3: {
    text: "The chicken coops have asked us to stop comparing them with you. We took the side of the hens. Pay up, and burn that carpet.",
    signed: "For the hens, the bank",
  },
  long1: {
    text: "Night fell on the inn, and in its till there was a silence where a sum should have been. Somewhere a pen was lifted, and wrote: tomorrow.",
    signed: "To be continued, the bank",
  },
  long2: {
    text: "The sum was short, as the days were. She who wrote to them had come to know the inn by what it lacked, and it lacked a great deal.",
    signed: "Chapter two, the bank",
  },
  long3: {
    text: "Nobody knew when the hens had left. Their coop stood clean and paid for, and from its door one could see the inn, which was neither.",
    signed: "From a longer work, the bank",
  },
  printed1: {
    text: "DEAR INN. YOU OWE MONEY.",
    signed: "THE BANK",
  },
  printed2: {
    text: "DEAR INN. YOU STILL OWE MONEY.",
    signed: "THE BANK",
  },
  printed3: {
    text: "DEAR INN. YOU OWE MONEY. THIS LETTER WILL REPEAT UNTIL YOU DON'T.",
    signed: "THE BANK",
  },
  plainVisit: {
    text: "We write without a reason tonight, which isn't like us. A Mr. Crewe directs this bank, and we would sweep on {{day}} if we were you.",
    signed: "Between ourselves, the bank",
  },
  gentleVisit: {
    text: "We only wanted to ask how you are, and to say that {{day}} is a lovely day for sweeping. Our director, Mr. Crewe, thinks so too.",
    signed: "Take care, the bank",
  },
  cruelVisit: {
    text: "Your floors are a disgrace on any day. On {{day}} they will be one with a witness, who is called Crewe and directs this bank.",
    signed: "We said nothing, the bank",
  },
  longVisit: {
    text: "On {{day}} a director comes down the road, as they do in such chapters. His name is Crewe, he counts beds, and no rug ever fooled him.",
    signed: "This page is lost, the bank",
  },
  afterCovered: {
    text: "Your file is lost for good, and a third of your mortgage was in it. One of us has left as well, and has taken her pen along.",
    signed: "Baffled, the bank",
  },
  afterNamed: {
    text: "DEAR INN, THANK YOU FOR YOUR HELP. SHE IS IN PARKING PERMITS NOW. LETTERS ARE PRINTED FROM TODAY.",
    signed: "THE BANK",
  },
  afterBooks: {
    text: "Your books were in order, for which nobody here was prepared. You owe a sixth less each day, and I am promoted. I may now sign.",
    signed: "Yours, Prudence Tull",
  },
  afterNothing: {
    text: "Mr. Crewe has been to see you, and nothing changes. We asked him about our letters. He didn't know that there were any.",
    signed: "As before, the bank",
  },
}

export const bankLettersEs: Letters = {
  plain1: {
    text: "Nos dicen que esta noche no puede pagarlo todo. Le pasa a la mejor de las posadas. Tenga la bondad de enviar el resto mañana.",
    signed: "Un cordial saludo, el banco",
  },
  plain2: {
    text: "Otra vez falta dinero. Lo de ayer nos pareció un despiste, y ahora sospechamos que es una costumbre. Haga el favor de encontrarlo.",
    signed: "Saludos, el banco",
  },
  plain3: {
    text: "Hemos financiado gallineros mejor llevados y con sábanas más limpias. Tu posada es una pocilga, y tus cuentas también. Paga ya.",
    signed: "Sin saludos, el banco",
  },
  gentle1: {
    text: "Esta noche falta un poquito. No pierda el sueño por eso, que ya lo pierde alguien de aquí.",
    signed: "Con suavidad, el banco",
  },
  gentle2: {
    text: "Falta dinero otra vez, y seguro que a usted también le duele. Tómese su tiempo, pero termine mañana.",
    signed: "Con comprensión, el banco",
  },
  gentle3: {
    text: "Aquí ponía algo sobre gallinas, y lo hemos tachado. Hace todo lo que puede, y eso es lo que nos preocupa.",
    signed: "Con cariño, el banco",
  },
  cruel1: {
    text: "Sus sábanas son un rumor, sus alfombras una prueba, y su pago un chiste. Envíe el resto mañana, y lávese antes las manos.",
    signed: "Sin afecto, el banco",
  },
  cruel2: {
    text: "Le enseñamos sus cuentas a nuestro auditor, que ha vuelto a casa de su madre. Duerme con la luz encendida. Pague.",
    signed: "Con asco, el banco",
  },
  cruel3: {
    text: "Los gallineros nos piden que no los comparemos más con usted. Estamos con las gallinas. Pague, y queme esa alfombra.",
    signed: "Por las gallinas, el banco",
  },
  long1: {
    text: "Cayó la noche, y en la caja de la posada había un silencio donde debía haber una suma. Una pluma se alzó, y escribió: mañana.",
    signed: "Continuará, el banco",
  },
  long2: {
    text: "La suma era corta, como los días. Quien les escribía conocía ya la posada por lo que le faltaba, y le faltaba muchísimo.",
    signed: "Capítulo dos, el banco",
  },
  long3: {
    text: "Nadie supo cuándo se fueron las gallinas. El gallinero quedó limpio y pagado, y desde él se veía la posada, que ni lo uno ni lo otro.",
    signed: "De una obra más larga, el banco",
  },
  printed1: {
    text: "ESTIMADA POSADA. DEBE DINERO.",
    signed: "EL BANCO",
  },
  printed2: {
    text: "ESTIMADA POSADA. SIGUE DEBIENDO DINERO.",
    signed: "EL BANCO",
  },
  printed3: {
    text: "ESTIMADA POSADA. DEBE DINERO. ESTA CARTA SE REPETIRÁ HASTA QUE NO.",
    signed: "EL BANCO",
  },
  plainVisit: {
    text: "Hoy escribimos sin motivo, cosa rara en nosotros. A este banco lo dirige un tal Crewe, y nosotros barreríamos el {{day}}.",
    signed: "Entre nosotros, el banco",
  },
  gentleVisit: {
    text: "Solo queríamos preguntar qué tal, y decirle que el {{day}} es un día precioso para barrer. El señor Crewe, el director, opina igual.",
    signed: "Cuídese, el banco",
  },
  cruelVisit: {
    text: "Sus suelos son una vergüenza cualquier día. El {{day}} lo serán con testigo, que se llama Crewe y dirige este banco.",
    signed: "No hemos dicho nada, el banco",
  },
  longVisit: {
    text: "El {{day}} llega por el camino un director, como en todo buen capítulo. Se llama Crewe, cuenta camas, y no hay alfombra que lo engañe.",
    signed: "Esta página se ha perdido, el banco",
  },
  afterCovered: {
    text: "Su expediente se ha perdido del todo, y con él un tercio de la hipoteca. También se ha ido una de nosotros, y se ha llevado la pluma.",
    signed: "Con perplejidad, el banco",
  },
  afterNamed: {
    text: "ESTIMADA POSADA, GRACIAS POR SU AYUDA. ELLA ESTÁ AHORA EN APARCAMIENTOS. DESDE HOY LAS CARTAS SE IMPRIMEN.",
    signed: "EL BANCO",
  },
  afterBooks: {
    text: "Sus cuentas estaban en orden, y aquí nadie se lo esperaba. Debe un sexto menos cada día, y a mí me han ascendido. Ya puedo firmar.",
    signed: "Suya, Prudence Tull",
  },
  afterNothing: {
    text: "El señor Crewe ha ido a verlos, y nada cambia. Le preguntamos por nuestras cartas. No sabía que hubiera.",
    signed: "Como siempre, el banco",
  },
}
