import type { Freed } from "@/src/outside/town/sim/state"
import type { Locale } from "@/src/shared/ui/locale"

/*
 * What those say out there who work at the inn as its staff once they are home. It goes into the words of the town: see townWords.ts.
 */

type StaffId = "sally" | "lyle" | "auguste" | "ramona"

type StaffWords = Readonly<{
  people: Readonly<
    Record<
      StaffId,
      Readonly<{
        name: string
        came: string
        says: Readonly<Record<Freed["does"], readonly string[]>>
      }>
    >
  >
}>

export const STAFF_WORDS: Readonly<Record<Locale, StaffWords>> = {
  en: {
    people: {
      sally: {
        name: "Sally",
        came: "Sally came home with you.",
        says: {
          waits: [
            "Wipe your feet!",
            "I've just done that step.",
            "If that's the driver, you're late.",
          ],
          follows: [
            "I'm going as fast as I can, hon.",
            "Is there a bus back?",
            "Look at this forest. When did anybody last sweep it?",
            "My sister will never believe this.",
          ],
          ducks: [
            "Oh, my back.",
            "I'm not here to work.",
            "Say when, hon. I'll need a hand up.",
          ],
          flees: ["I've left the floor wet!", "I'm on my break!"],
          hides: ["Not today, hon.", "It'll still be dirty tomorrow."],
        },
      },
      lyle: {
        name: "Lyle",
        came: "Lyle came home with you.",
        says: {
          waits: [
            "It's not started yet. Give it a minute.",
            "Are you the tow truck?",
            "I'm nearly dressed!",
          ],
          follows: [
            "I'd go faster, but it's my other back.",
            "Is it far? Is there a chair?",
            "I left my good hammer there. Well. My hammer.",
            "I hope you've told them I'll be late.",
          ],
          ducks: ["I was going to lie down anyway.", "Tell me when. No hurry."],
          flees: [
            "I've just remembered something! Somewhere else!",
            "My grandmother needs me!",
          ],
          hides: ["I'm not in today.", "Back in ten minutes."],
        },
      },
      auguste: {
        name: "Auguste",
        came: "Auguste came home with you.",
        says: {
          waits: [
            "Who did this to an egg?",
            "Twelve plates! And nobody's eating!",
            "Shut the door! It'll fall!",
          ],
          follows: [
            "I've left something on the stove.",
            "Is there butter where we're going?",
            "I don't run. I simmer.",
          ],
          ducks: [
            "I'm not dressed for the ground.",
            "It smells of mushrooms down here. Good ones.",
          ],
          flees: ["They're in my kitchen!", "I take that personally!"],
          hides: ["The chef is out.", "Not until they've washed their hands."],
        },
      },
      ramona: {
        name: "Ramona",
        came: "Ramona came home with you.",
        says: {
          waits: [
            "Please wipe your shoes.",
            "Stand clear, please.",
            "This bed is made. Keep it so.",
          ],
          follows: [
            "I've seen worse decks.",
            "I'd like to be there by nine.",
            "Somebody should rake this forest.",
          ],
          ducks: ["This ground isn't clean.", "Very well. Briefly."],
          flees: ["Excuse me. Excuse me!", "None of this is in order!"],
          hides: [
            "I'm not to be disturbed.",
            "They'll have to come back later.",
          ],
        },
      },
    },
  },
  es: {
    people: {
      sally: {
        name: "Sally",
        came: "Sally ha venido contigo.",
        says: {
          waits: [
            "¡Límpiate los pies!",
            "Ese escalón acabo de fregarlo.",
            "Si eres el conductor, llegas tarde.",
          ],
          follows: [
            "Voy todo lo rápido que puedo, cielo.",
            "¿Hay autobús de vuelta?",
            "Mira este bosque. ¿Cuándo lo barrieron por última vez?",
            "Mi hermana no se lo va a creer.",
          ],
          ducks: [
            "Ay, mi espalda.",
            "No he venido a trabajar.",
            "Avísame, cielo. Me tendrás que ayudar a levantarme.",
          ],
          flees: ["¡He dejado el suelo mojado!", "¡Estoy en mi descanso!"],
          hides: ["Hoy no, cielo.", "Mañana seguirá sucio."],
        },
      },
      lyle: {
        name: "Lyle",
        came: "Lyle ha venido contigo.",
        says: {
          waits: [
            "Aún no arranca. Dale un minuto.",
            "¿Eres el de la grúa?",
            "¡Ya casi estoy vestido!",
          ],
          follows: [
            "Iría más rápido, pero me duele la otra espalda.",
            "¿Está lejos? ¿Hay una silla?",
            "Me he dejado ahí mi martillo bueno. Bueno. Mi martillo.",
            "Espero que les hayas dicho que llego tarde.",
          ],
          ducks: ["Si ya me iba a tumbar.", "Tú avisa. Sin prisa."],
          flees: [
            "¡Me acabo de acordar de algo! ¡En otra parte!",
            "¡Mi abuela me necesita!",
          ],
          hides: ["Hoy no he venido.", "Vuelvo en diez minutos."],
        },
      },
      auguste: {
        name: "Auguste",
        came: "Auguste ha venido contigo.",
        says: {
          waits: [
            "¿Quién le ha hecho esto a un huevo?",
            "¡Doce platos! ¡Y no come nadie!",
            "¡Cierra la puerta! ¡Que se baja!",
          ],
          follows: [
            "Me he dejado algo al fuego.",
            "¿Hay mantequilla adonde vamos?",
            "Yo no corro. Yo voy a fuego lento.",
          ],
          ducks: [
            "No voy vestido para el suelo.",
            "Aquí abajo huele a setas. De las buenas.",
          ],
          flees: ["¡Están en mi cocina!", "¡Me lo tomo a lo personal!"],
          hides: ["El chef no está.", "Hasta que no se laven las manos, no."],
        },
      },
      ramona: {
        name: "Ramona",
        came: "Ramona ha venido contigo.",
        says: {
          waits: [
            "Límpiese los zapatos, por favor.",
            "Apártense, por favor.",
            "Esta cama está hecha. Que siga así.",
          ],
          follows: [
            "He visto cubiertas peores.",
            "Me gustaría llegar antes de las nueve.",
            "Alguien debería rastrillar este bosque.",
          ],
          ducks: ["Este suelo no está limpio.", "Está bien. Un momento."],
          flees: ["Disculpen. ¡Disculpen!", "¡Aquí no hay nada en orden!"],
          hides: ["No se me puede molestar.", "Tendrán que volver más tarde."],
        },
      },
    },
  },
}
