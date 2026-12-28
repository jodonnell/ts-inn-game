import type { HeardId, LineId } from "@/src/outside/town/sim/lines"
import type { Freed } from "@/src/outside/town/sim/state"
import type { Locale } from "@/src/shared/ui/locale"

/*
 * What those say, and what is said of them, who work at the inn as its staff once they are home. It
 * goes into the words of the town: see townWords.ts.
 */

type StaffId = "sally" | "lyle" | "auguste" | "ramona"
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
        "The path goes on from there, to where the loggers lived. Somebody tries to start a van. Every morning. And then he tells it why he can't come in.",
        "I'd know that voice anywhere. It's a long way, hon. I'd put something over my face for it.",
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
      lyleThanks: [
        "I'd have come by myself. My van won't start.",
        "I've called in sick from there every morning. Nobody ever called back.",
        "I can mend a floor, and I can reach a cobweb. Not both at once, so don't ask.",
      ],
      lyleTells: [
        "There's somebody in the kitchen, in that house by my van. He shouts at an egg.",
        "Every morning. By the sound of it, it's always the same egg.",
        "I never went in. I thought, somebody should. Then I thought, not me.",
      ],
      lyleWorks: ["I'm on it. Nearly."],
      lyleRests: [
        "Nothing's fallen down since I last looked. I'll look again later.",
      ],
      lyleHasNoRoom: [
        "I could sleep in my van. But it's out there, and I'm in here. Have you got a room?",
      ],
      lyleGetsRoom: [
        "There's a cobweb in here. I'll leave it. We'll get on.",
        "I start at eight. If I'm late, it's my grandmother.",
      ],
      lyleIsHungry: [
        "I can't hold a hammer on an empty stomach. I can hardly hold one on a full one.",
      ],
      lyleIsThirsty: [
        "My mouth's as dry as that web up there. So we both just hang about.",
      ],
      lyleInDark: ["I can't see the nail. I'd still find my thumb, though."],
      lyleInBadAir: ["My head's going round. For once that's not an excuse."],
      augusteThanks: [
        "You let the cold in. Never mind. It had no flavor anyway.",
        "They got up in the middle of breakfast and walked out into the woods. Twelve plates. Nobody finished.",
        "I've kept one egg warm ever since. I'd like to cook for people who sit still.",
      ],
      augusteTells: [
        "There's a woman where I was. She does the bunks, behind the kitchen. She makes the beds, every morning.",
        "Nobody sleeps in them. So she makes them again.",
        "She told me my apron was a disgrace. I'd like to hear it once more.",
      ],
      augusteWorks: ["Out of my kitchen! Or at least out of my way."],
      augusteRests: [
        "The next breakfast is tomorrow. I'm thinking about it already.",
      ],
      augusteHasNoRoom: [
        "A chef who sleeps on a chair wakes up as a waiter. I need a room.",
      ],
      augusteGetsRoom: [
        "It's small, it's quiet, and nothing's burning. I'll get used to it.",
        "I'm up before six. Bring me something from the larder in time. And nobody touch my pan.",
      ],
      augusteIsHungry: ["I feed everybody, and nobody feeds me. I could weep."],
      augusteIsThirsty: [
        "Soup is water with manners. I haven't even got the water.",
      ],
      augusteInDark: [
        "I cook by ear anyway. But I'd like to know what I'm hearing.",
      ],
      augusteInBadAir: [
        "Something's off, and it isn't the eggs. My head is spinning.",
      ],
      augusteCannot: [
        "You've a larder, and you've a table. In between there should be a kitchen. Build one, and wake me.",
      ],
      ramonaThanks: [
        "Your shoes are muddy. I'll overlook it once.",
        "I ran cruise ships. Then somebody told me that the woods were quieter.",
        "Three beds, made every morning, and nobody ever slept in one. I've never had better guests.",
      ],
      ramonaTells: [
        "One cleans round people. They forget that one is there.",
        "The mechanic at the gas station won a painting at cards. It's in his locker, in the garage.",
        "He still stands at his bench. He doesn't wish to discuss it.",
      ],
      ramonaWorks: ["Stand clear, please."],
      ramonaRests: ["Nothing left to clean. I ran cruise ships."],
      ramonaHasNoRoom: [
        "I can't keep a house in order in which I haven't got a door to shut.",
      ],
      ramonaGetsRoom: [
        "I've made the bed again. It was nearly right.",
        "I begin at nine, and I'm never late. Please don't be in the way.",
      ],
      ramonaIsHungry: [
        "I don't work on an empty stomach. It makes a noise, and people turn round.",
      ],
      ramonaIsThirsty: [
        "The bucket needs water, and so do I. The bucket can wait.",
      ],
      ramonaInDark: [
        "I can't see whether it's clean. So I must assume that it isn't.",
      ],
      ramonaInBadAir: ["I feel faint. I don't approve of it."],
      ramonaCannot: [
        "These few rooms are taken care of. Build a wing, and I'll keep it.",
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
    tasks: {
      sally:
        "Somebody sweeps at night, in an ambulance in the woods beyond the diner.",
      lyle: "Somebody tries to start a van every morning, in the loggers' yard past the ambulance.",
      auguste:
        "Somebody shouts at an egg in the loggers' house, past the ambulance.",
      ramona:
        "Somebody makes the bunks in the loggers' house, past the ambulance. Nobody sleeps in them.",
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
        "Desde ahí el camino sigue, hasta donde vivían los leñadores. Alguien intenta arrancar una furgoneta. Cada mañana. Y luego le cuenta por qué no puede venir.",
        "Esa voz la conozco. Está lejos, cielo. Yo me taparía la cara para ir.",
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
      lyleThanks: [
        "Habría venido solo. No me arranca la furgoneta.",
        "He llamado cada mañana para decir que estaba malo. Nadie me ha devuelto la llamada.",
        "Sé arreglar un suelo y sé llegar a una telaraña. Las dos cosas a la vez no, así que no me lo pidas.",
      ],
      lyleTells: [
        "Hay alguien en la cocina, en esa casa junto a mi furgoneta. Le grita a un huevo.",
        "Cada mañana. Por cómo suena, siempre es el mismo huevo.",
        "No llegué a entrar. Pensé: alguien debería. Y luego pensé: yo no.",
      ],
      lyleWorks: ["Estoy en ello. Casi."],
      lyleRests: [
        "No se ha caído nada desde la última vez que miré. Luego vuelvo a mirar.",
      ],
      lyleHasNoRoom: [
        "Podría dormir en mi furgoneta. Pero está ahí fuera, y yo aquí dentro. ¿Tienes una habitación?",
      ],
      lyleGetsRoom: [
        "Aquí hay una telaraña. La voy a dejar. Nos llevaremos bien.",
        "Empiezo a las ocho. Si llego tarde, es por mi abuela.",
      ],
      lyleIsHungry: [
        "Con el estómago vacío no sujeto un martillo. Con el estómago lleno, por los pelos.",
      ],
      lyleIsThirsty: [
        "Tengo la boca tan seca como esa telaraña. Así que aquí estamos, colgados los dos.",
      ],
      lyleInDark: ["No veo el clavo. El pulgar sí que lo encontraría."],
      lyleInBadAir: ["Me da vueltas la cabeza. Por una vez no es una excusa."],
      augusteThanks: [
        "Has dejado entrar el frío. Da igual. No sabía a nada.",
        "Se levantaron a mitad del desayuno y se fueron al bosque. Doce platos. Nadie terminó.",
        "Desde entonces tengo un huevo al calor. Me gustaría cocinar para gente que se quede sentada.",
      ],
      augusteTells: [
        "Hay una mujer donde yo estaba. Se ocupa de las literas, detrás de la cocina. Hace las camas, cada mañana.",
        "Nadie duerme en ellas. Así que las vuelve a hacer.",
        "Me dijo que mi delantal era una vergüenza. Me gustaría oírlo otra vez.",
      ],
      augusteWorks: ["¡Fuera de mi cocina! O al menos, de en medio."],
      augusteRests: ["El próximo desayuno es mañana. Ya lo estoy pensando."],
      augusteHasNoRoom: [
        "Un chef que duerme en una silla se despierta de camarero. Necesito una habitación.",
      ],
      augusteGetsRoom: [
        "Es pequeña, es tranquila y no se quema nada. Me acostumbraré.",
        "Me levanto antes de las seis. Tráeme algo de la despensa a tiempo. Y que nadie toque mi sartén.",
      ],
      augusteIsHungry: [
        "Doy de comer a todos, y a mí nadie. Me dan ganas de llorar.",
      ],
      augusteIsThirsty: [
        "La sopa es agua con modales. Y yo no tengo ni el agua.",
      ],
      augusteInDark: [
        "Total, yo cocino de oído. Pero me gustaría saber qué estoy oyendo.",
      ],
      augusteInBadAir: [
        "Aquí hay algo pasado, y no son los huevos. Me da vueltas la cabeza.",
      ],
      augusteCannot: [
        "Tienes una despensa y tienes una mesa. En medio debería haber una cocina. Constrúyela y despiértame.",
      ],
      ramonaThanks: [
        "Trae barro en los zapatos. Se lo paso una vez.",
        "Yo llevaba cruceros. Luego alguien me dijo que en el bosque había más calma.",
        "Tres camas, hechas cada mañana, y nadie durmió nunca en ninguna. Jamás he tenido mejores huéspedes.",
      ],
      ramonaTells: [
        "Una limpia alrededor de la gente. Se olvidan de que está.",
        "El mecánico de la gasolinera ganó un cuadro a las cartas. Está en su taquilla, en el taller.",
        "Sigue en su banco. No desea hablar de ello.",
      ],
      ramonaWorks: ["Apártense, por favor."],
      ramonaRests: ["No queda nada que limpiar. Yo llevaba cruceros."],
      ramonaHasNoRoom: [
        "No puedo llevar una casa en la que no tengo ni una puerta que cerrar.",
      ],
      ramonaGetsRoom: [
        "He vuelto a hacer la cama. Estaba casi bien.",
        "Empiezo a las nueve, y nunca llego tarde. Por favor, no estorben.",
      ],
      ramonaIsHungry: [
        "Con el estómago vacío no trabajo. Hace ruido, y la gente se da la vuelta.",
      ],
      ramonaIsThirsty: [
        "El cubo necesita agua, y yo también. El cubo puede esperar.",
      ],
      ramonaInDark: ["No veo si está limpio. Así que debo suponer que no."],
      ramonaInBadAir: ["Me siento desfallecer. No lo apruebo."],
      ramonaCannot: [
        "De estas pocas habitaciones ya se ocupan. Construya un ala, y yo la llevo.",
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
    tasks: {
      sally:
        "Alguien barre de noche en una ambulancia, en el bosque, más allá de la cafetería.",
      lyle: "Alguien intenta arrancar una furgoneta cada mañana, en el patio de los leñadores, pasada la ambulancia.",
      auguste:
        "Alguien le grita a un huevo en la casa de los leñadores, pasada la ambulancia.",
      ramona:
        "Alguien hace las literas en la casa de los leñadores, pasada la ambulancia. Nadie duerme en ellas.",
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
        "You hear things when you sweep, hon. People think you're part of the broom.",
        "There's somebody at the school, over on the far side of town. One blow with a hammer. Then nothing for an hour.",
        "I'd know that hammer anywhere. Tell him he's late, hon.",
      ],
      lyleThanks: [
        "I'd have come by myself. My van won't start.",
        "I only went in there to mend one board. It's a school. It's all boards.",
        "I can mend a floor, and I can reach a cobweb. Not both at once, so don't ask.",
      ],
      lyleTells: [
        "There's somebody at the station. He shouts at an egg.",
        "Every morning. By the sound of it, it's always the same egg.",
        "I never went in. I thought, somebody should. Then I thought, not me.",
      ],
      augusteThanks: [
        "You let the cold in. Never mind. It had no flavor anyway.",
        "They got up in the middle of breakfast and went for their train. Twelve plates. There was no train.",
        "I've kept one egg warm ever since. I'd like to cook for people who sit still.",
      ],
      augusteTells: [
        "There's a woman in the Grand Hotel. She makes the beds, every morning.",
        "Nobody sleeps in them. So she makes them again.",
        "She told me my apron was a disgrace. I'd like to hear it once more.",
      ],
      ramonaThanks: [
        "Your shoes are muddy. I'll overlook it once.",
        "I ran cruise ships. Then somebody told me that a hotel was quieter.",
        "Every bed made, every morning, and nobody ever slept in one. I've never had better guests.",
      ],
      ramonaTells: [
        "One cleans round people. They forget that one is there.",
        "The best room where I was had brioche every Sunday, and never once looked at the price.",
        "Whatever they had is still in there. So are they. They have never checked out.",
      ],
    },
    tasks: {
      sally: "Somebody sweeps at night, at the fair.",
      lyle: "One blow with a hammer, and then nothing for an hour. At the school.",
      auguste: "Somebody shouts at an egg at the station.",
      ramona:
        "Somebody makes the beds in the Grand Hotel. Nobody sleeps in them.",
    },
  },
  es: {
    lines: {
      sallyThanks: [
        STAFF_WORDS.es.lines.sallyThanks[0],
        "Perdí el autobús. Y ahí estaba esa feria, con las luces encendidas y nadie dentro. Si vieras cómo estaba el suelo.",
        STAFF_WORDS.es.lines.sallyThanks[2],
      ],
      sallyTells: [
        "Barriendo se oye de todo, cielo. La gente cree que eres parte de la escoba.",
        "Hay alguien en la escuela, en la otra punta del pueblo. Un martillazo. Y luego nada durante una hora.",
        "Ese martillo lo conozco. Dile que llega tarde, cielo.",
      ],
      lyleThanks: [
        "Habría venido solo. No me arranca la furgoneta.",
        "Solo entré a arreglar una tabla. Es una escuela. Todo son tablas.",
        "Sé arreglar un suelo y sé llegar a una telaraña. Las dos cosas a la vez no, así que no me lo pidas.",
      ],
      lyleTells: [
        "Hay alguien en la estación. Le grita a un huevo.",
        "Cada mañana. Por cómo suena, siempre es el mismo huevo.",
        "No llegué a entrar. Pensé: alguien debería. Y luego pensé: yo no.",
      ],
      augusteThanks: [
        "Has dejado entrar el frío. Da igual. No sabía a nada.",
        "Se levantaron a mitad del desayuno para coger el tren. Doce platos. No había tren.",
        "Desde entonces tengo un huevo al calor. Me gustaría cocinar para gente que se quede sentada.",
      ],
      augusteTells: [
        "Hay una mujer en el Gran Hotel. Hace las camas, cada mañana.",
        "Nadie duerme en ellas. Así que las vuelve a hacer.",
        "Me dijo que mi delantal era una vergüenza. Me gustaría oírlo otra vez.",
      ],
      ramonaThanks: [
        "Trae barro en los zapatos. Se lo paso una vez.",
        "Yo llevaba cruceros. Luego alguien me dijo que en un hotel había más calma.",
        "Todas las camas hechas, cada mañana, y nadie durmió nunca en ninguna. Jamás he tenido mejores huéspedes.",
      ],
      ramonaTells: [
        "Una limpia alrededor de la gente. Se olvidan de que está.",
        "La mejor habitación de donde yo estaba pedía brioche todos los domingos, y nunca miró el precio.",
        "Lo que tenían sigue dentro. Y ellos también. Nunca dejaron la habitación.",
      ],
    },
    tasks: {
      sally: "Alguien barre de noche en la feria.",
      lyle: "Un martillazo, y luego nada durante una hora. En la escuela.",
      auguste: "Alguien le grita a un huevo en la estación.",
      ramona: "Alguien hace las camas en el Gran Hotel. Nadie duerme en ellas.",
    },
  },
}
