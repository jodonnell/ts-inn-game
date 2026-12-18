import i18next from "i18next"
import type { RoomNpc } from "@/src/old/game/roomState"
import type { DialogNode } from "@/src/old/game/conversation"

const resources = {
  en: {
    translation: {
      conversation: {
        npcs: {
          guestComplaint: {
            dialog: {
              message:
                "Guest: There is water dripping from the ceiling and a puddle on the floor. I can't sleep in there. Do you have another room?",
            },
          },
          guestReassigned: {
            dialog: {
              message:
                "Guest: Thank you for the other room. Here is the old key for the rack. I'm glad I can finally rest.",
            },
          },
          guestAssigned: {
            dialog: {
              message:
                "Guest: Thank you for the key. Here is 50 for the room. I can finally get some rest.",
            },
          },
          guest: {
            dialog: {
              message:
                "Guest: That storm flooded the road. I'm soaked through and haven't slept all night. Do you have a room?",
              choices: [
                {
                  label: "I'll see what I can do.",
                  next: { message: "Guest: Thank you. I'll wait here." },
                },
                {
                  label: "I'm sorry, we can't take you tonight.",
                  next: {
                    message:
                      "Guest: I understand. I'll keep walking and hope somewhere else has space.",
                    outcome: "guestTurnedAway",
                  },
                },
              ],
            },
          },
          manager: {
            dialog: {
              message:
                "Chief: I'm so hungry for lunch maybe I'll eat some chocolate covered almonds with a 10oz whiskey to wash it down!",
              choices: [
                {
                  label: "Maybe you should eat some vegetables and row!",
                  next: {
                    message: "Chief: Chiiiiiiiiii!  I'm 147.3 and proud of it!",
                  },
                },
                {
                  label: "Chief anything you do I am 100% in favor of!",
                  next: {
                    message:
                      "Chief: Thank u bubby, treat me gentle!  *Gulp gulp gulp*",
                  },
                },
              ],
            },
          },
        },
      },
    },
  },
  es: {
    translation: {
      conversation: {
        npcs: {
          guestComplaint: {
            dialog: {
              message:
                "Huésped: Cae agua del techo y hay un charco en el suelo. No puedo dormir ahí. ¿Tiene otra habitación?",
            },
          },
          guestReassigned: {
            dialog: {
              message:
                "Huésped: Gracias por la otra habitación. Aquí tiene la llave anterior para el llavero. Por fin podré descansar.",
            },
          },
          guestAssigned: {
            dialog: {
              message:
                "Huésped: Gracias por la llave. Aquí tiene 50 por la habitación. Por fin podré descansar.",
            },
          },
          guest: {
            dialog: {
              message:
                "Huésped: La tormenta inundó el camino. Estoy empapado y no he dormido en toda la noche. ¿Tiene una habitación?",
              choices: [
                {
                  label: "Veré qué puedo hacer.",
                  next: { message: "Huésped: Gracias. Esperaré aquí." },
                },
                {
                  label: "Lo siento, no podemos alojarle esta noche.",
                  next: {
                    message:
                      "Huésped: Entiendo. Seguiré caminando y espero que haya sitio en otro lugar.",
                    outcome: "guestTurnedAway",
                  },
                },
              ],
            },
          },
          manager: {
            dialog: {
              message:
                "Chief: Tengo tanta hambre para el almuerzo que tal vez coma almendras cubiertas de chocolate con un whisky de 10 oz para acompaniarlas!",
              choices: [
                {
                  label: "¡Quizás deberías comer algunas verduras y remar!",
                  next: {
                    message:
                      "Chief: ¡Jefffffffff! ¡Estoy en 147.3 y orgulloso de ello!",
                  },
                },
                {
                  label: "¡Jefe, cualquier cosa que hagas, estoy 100% a favor!",
                  next: {
                    message:
                      "Chief: Gracias, bubby, trátame con suavidad. *Glup glup glup*",
                  },
                },
              ],
            },
          },
        },
      },
    },
  },
} as const

export type GameLocale = keyof typeof resources

export const getGameLocale = (
  language: string | null | undefined,
): GameLocale => {
  const locale = language?.split("-")[0]
  return locale === "es" ? "es" : "en"
}

export type GameText = {
  npcDialog: (npc: Pick<RoomNpc, "id" | "dialogKey">) => DialogNode
  npcGreeting: (npc: Pick<RoomNpc, "id" | "dialogKey">) => string
  npcResponses: (npc: Pick<RoomNpc, "id" | "dialogKey">) => string[]
}

export const createGameText = (locale: GameLocale = "en"): GameText => {
  const i18n = i18next.createInstance()

  void i18n.init({
    fallbackLng: "en",
    initAsync: false,
    interpolation: {
      escapeValue: false,
    },
    lng: locale,
    resources,
  })

  const npcDialog = (npc: Pick<RoomNpc, "id" | "dialogKey">) =>
    i18n.t(`conversation.npcs.${npc.dialogKey ?? npc.id}.dialog`, {
      defaultValue: i18n.t("conversation.npcs.manager.dialog", {
        returnObjects: true,
      }),
      returnObjects: true,
    }) as DialogNode

  return {
    npcDialog,
    npcGreeting: (npc) => npcDialog(npc).message,
    npcResponses: (npc) =>
      npcDialog(npc).choices?.map((choice) => choice.label) ?? [],
  }
}
