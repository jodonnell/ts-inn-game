import i18next from "i18next"
import type { ChoiceId, LineId } from "@/src/sim/dialogue"

/** Everything said in one language. Leaving any of it out is a type error. */
type Dialogue = Readonly<{
  line: Readonly<Record<LineId, string>>
  choice: Readonly<Record<ChoiceId, string>>
}>

export const LOCALES = ["en", "es"] as const
export type Locale = (typeof LOCALES)[number]

const dialogue: Readonly<Record<Locale, Dialogue>> = {
  en: {
    line: {
      needsRoom:
        "Guest: That storm flooded the road. I'm soaked through and haven't slept all night. Do you have a room?",
      willWait: "Guest: Thank you. I'll wait here.",
      turnedAway:
        "Guest: I understand. I'll keep walking and hope somewhere else has space.",
      assigned:
        "Guest: Thank you for the key. Here is 50 for the room. I can finally get some rest.",
      reassigned:
        "Guest: Thank you for the other room. Here is the old key for the rack. I'm glad I can finally rest.",
      complaint:
        "Guest: There is water dripping from the ceiling and a puddle on the floor. I can't sleep in there. Do you have another room?",
    },
    choice: {
      seeWhatICanDo: "I'll see what I can do.",
      noRoomTonight: "I'm sorry, we can't take you tonight.",
    },
  },
  es: {
    line: {
      needsRoom:
        "Huésped: La tormenta inundó el camino. Estoy empapado y no he dormido en toda la noche. ¿Tiene una habitación?",
      willWait: "Huésped: Gracias. Esperaré aquí.",
      turnedAway:
        "Huésped: Entiendo. Seguiré caminando y espero que haya sitio en otro lugar.",
      assigned:
        "Huésped: Gracias por la llave. Aquí tiene 50 por la habitación. Por fin podré descansar.",
      reassigned:
        "Huésped: Gracias por la otra habitación. Aquí tiene la llave anterior para el llavero. Por fin podré descansar.",
      complaint:
        "Huésped: Cae agua del techo y hay un charco en el suelo. No puedo dormir ahí. ¿Tiene otra habitación?",
    },
    choice: {
      seeWhatICanDo: "Veré qué puedo hacer.",
      noRoomTonight: "Lo siento, no podemos alojarle esta noche.",
    },
  },
}

export type Words = Readonly<{
  line: (id: LineId) => string
  choice: (id: ChoiceId) => string
}>

/** The words for the ids in the game's state, in one language. */
export const createWords = (locale: Locale): Words => {
  const i18n = i18next.createInstance()
  void i18n.init({
    initAsync: false,
    interpolation: { escapeValue: false },
    lng: locale,
    resources: { [locale]: { translation: dialogue[locale] } },
  })
  return {
    line: (id) => i18n.t(`line.${id}`),
    choice: (id) => i18n.t(`choice.${id}`),
  }
}
