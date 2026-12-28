import type { HeardId, LineId } from "@/src/outside/town/sim/lines"
import type { Freed } from "@/src/outside/town/sim/state"
import type { Locale } from "@/src/shared/ui/locale"

/*
 * What those say, and what is said of them, who work at the inn as its staff once they are home. It
 * goes into the words of the town: see townWords.ts.
 */

type StaffId = "sally"
/** Which lines are theirs. */
type StaffLineId = Extract<LineId, `${StaffId}${string}`>

type StaffWords = Readonly<{
  lines: Readonly<Record<StaffLineId, readonly string[]>>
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
  tasks: Readonly<Record<Extract<HeardId, StaffId>, string>>
}>

export const STAFF_WORDS: Readonly<Record<Locale, StaffWords>> = {
  en: {
    lines: {
      sallyThanks: [
        "You took your time, hon.",
        "I missed my bus. And there it stood, with its doors open and nobody in it. You should have seen the state of that floor.",
        "It's clean now. Well. Cleaner. If your place looks the same, I'll need a chair first.",
      ],
      sallyTells: [
        "You hear things when you sweep, hon. People think you're part of the broom.",
        "The mechanic at the gas station won a painting at cards. It's in his locker, in the garage. He's afraid of who lost it.",
        "He still stands there, at his bench. I wouldn't ask him about it.",
      ],
      sallyWorks: ["I'm going as fast as I can, hon."],
      sallyRests: ["I'm on my break, hon. It's a long one."],
      sallyHasNoRoom: [
        "I'm not sweeping round the chair I sleep in, hon. Have you a room? I'll do the bed myself.",
      ],
      sallyGetsRoom: [
        "Who made this bed? No, don't tell me.",
        "I start at ten. I finish at half past two. If I do it any faster, people get used to it.",
      ],
      sallyIsHungry: [
        "Nothing to eat, nothing gets swept. I didn't make the rule, hon. My knees did.",
      ],
      sallyIsThirsty: [
        "I've a full bucket and nothing to drink. Don't you give me ideas, hon.",
      ],
      sallyInDark: ["I can't see the dirt, hon. So there isn't any."],
      sallyInBadAir: [
        "I'm dizzy, hon, and I haven't even bent down yet. I'll sit until that's gone.",
      ],
    },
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
    },
    tasks: {
      sally:
        "Somebody sweeps at night, in an ambulance in the woods beyond the diner.",
    },
  },
  es: {
    lines: {
      sallyThanks: [
        "Te lo has tomado con calma, cielo.",
        "Perdí el autobús. Y ahí estaba esa cosa, con las puertas abiertas y nadie dentro. Si vieras cómo estaba el suelo.",
        "Ahora está limpio. Bueno. Más limpio. Si en tu casa está igual, primero necesito una silla.",
      ],
      sallyTells: [
        "Barriendo se oye de todo, cielo. La gente cree que eres parte de la escoba.",
        "El mecánico de la gasolinera ganó un cuadro a las cartas. Está en su taquilla, en el taller. Tiene miedo de quien lo perdió.",
        "Sigue ahí, en su banco. Yo no le preguntaría por él.",
      ],
      sallyWorks: ["Voy todo lo rápido que puedo, cielo."],
      sallyRests: ["Estoy en mi descanso, cielo. Es de los largos."],
      sallyHasNoRoom: [
        "No voy a barrer alrededor de la silla en la que duermo, cielo. ¿Tienes una habitación? La cama la hago yo.",
      ],
      sallyGetsRoom: [
        "¿Quién ha hecho esta cama? No, no me lo digas.",
        "Empiezo a las diez. Acabo a las dos y media. Si voy más rápido, la gente se acostumbra.",
      ],
      sallyIsHungry: [
        "Si no se come, no se barre. La regla no es mía, cielo. Es de mis rodillas.",
      ],
      sallyIsThirsty: [
        "Tengo el cubo lleno y nada que beber. No me des ideas, cielo.",
      ],
      sallyInDark: ["No veo la suciedad, cielo. Así que no la hay."],
      sallyInBadAir: [
        "Estoy mareada, cielo, y aún no me he agachado. Me siento hasta que se pase.",
      ],
    },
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
    },
    tasks: {
      sally:
        "Alguien barre de noche en una ambulancia, en el bosque, más allá de la cafetería.",
    },
  },
}

/** What is said otherwise about the town that there was before. */
export const STAFF_OF_OLD: Readonly<
  Record<
    Locale,
    Readonly<{
      lines: Partial<StaffWords["lines"]>
      tasks: Partial<StaffWords["tasks"]>
    }>
  >
> = {
  en: {
    lines: {
      sallyThanks: [
        STAFF_WORDS.en.lines.sallyThanks[0],
        "I missed my bus. And there stood that fair, with its lights on and nobody in it. You should have seen the state of that floor.",
        STAFF_WORDS.en.lines.sallyThanks[2],
      ],
      sallyTells: [
        STAFF_WORDS.en.lines.sallyTells[0],
        "The Grand Hotel, across the avenue. They had brioche every Sunday and never once looked at the price.",
        "Whatever they had, it's still in there. So is whoever has never checked out. I wouldn't do that room for double.",
      ],
    },
    tasks: { sally: "Somebody sweeps at night, at the fair." },
  },
  es: {
    lines: {
      sallyThanks: [
        STAFF_WORDS.es.lines.sallyThanks[0],
        "Perdí el autobús. Y ahí estaba esa feria, con las luces encendidas y nadie dentro. Si vieras cómo estaba el suelo.",
        STAFF_WORDS.es.lines.sallyThanks[2],
      ],
      sallyTells: [
        STAFF_WORDS.es.lines.sallyTells[0],
        "El Gran Hotel, al otro lado de la avenida. Pedían brioche todos los domingos y nunca miraron el precio.",
        "Lo que tenían sigue dentro. Y también quien nunca dejó la habitación. Yo esa no la hago ni por el doble.",
      ],
    },
    tasks: { sally: "Alguien barre de noche en la feria." },
  },
}
