import { createRoomState } from "@/src/game/roomState"
import { describe, expect, it } from "vitest"
import { createGameText } from "@/src/game/localization"

describe("game localization", () => {
  it("lets the soaked guest request a room without assigning one", () => {
    expect(createGameText("en").npcDialog({ id: "guest" })).toEqual({
      message:
        "Guest: That storm flooded the road. I'm soaked through and haven't slept all night. Do you have a room?",
    })
    expect(createGameText("es").npcGreeting({ id: "guest" })).toBe(
      "Huésped: La tormenta inundó el camino. Estoy empapado y no he dormido en toda la noche. ¿Tiene una habitación?",
    )
  })

  it("translates the manager greeting by locale", () => {
    expect(createGameText("en").npcGreeting({ id: "manager" })).toBe(
      "Chief: I'm so hungry for lunch maybe I'll eat some chocolate covered almonds with a 10oz whiskey to wash it down!",
    )

    expect(createGameText("es").npcGreeting({ id: "manager" })).toBe(
      "Chief: Tengo tanta hambre para el almuerzo que tal vez coma almendras cubiertas de chocolate con un whisky de 10 oz para acompaniarlas!",
    )
  })

  it("builds the manager dialog tree", () => {
    expect(createGameText("en").npcDialog({ id: "manager" })).toEqual({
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
            message: "Chief: Thank u bubby, treat me gentle!  *Gulp gulp gulp*",
          },
        },
      ],
    })
  })
})

it.each(["en", "es"] as const)(
  "acknowledges payment after handoff in %s",
  (locale) => {
    const room = createRoomState()
    room.toggleRoomKey("room-2")
    room.handKeyToGuest()
    const text = createGameText(locale)
    expect(text.npcGreeting(room.openingGuest.npc)).toContain("50")
    expect(text.npcGreeting(room.openingGuest.npc)).not.toContain("?")
  },
)

it.each([
  ["en", "water", "other room"],
  ["es", "agua", "otra habitación"],
] as const)(
  "explains the leak complaint and replacement in %s",
  (locale, complaint, replacement) => {
    const text = createGameText(locale)
    expect(
      text.npcGreeting({ id: "guest", dialogKey: "guestComplaint" }),
    ).toContain(complaint)
    const reply = text.npcGreeting({
      id: "guest",
      dialogKey: "guestReassigned",
    })
    expect(reply).toContain(replacement)
    expect(reply).not.toContain("50")
  },
)
