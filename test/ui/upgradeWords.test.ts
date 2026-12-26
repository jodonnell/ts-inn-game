import { describe, expect, it } from "vitest"
import { bedIdOf } from "@/src/sim/betterBeds"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { innItemsIn, itemsIn } from "@/src/sim/shop"
import { createWords } from "@/src/ui/words"
import { LOCALES } from "@/src/shared/ui/locale"

/*
 * What the shop says of each thing that a player or the inn can buy.
 */

describe.each(LOCALES)("the words for things in the shop in %s", (locale) => {
  const words = createWords(locale)
  const all = [...itemsIn(CONFIG), ...innItemsIn(CONFIG)]

  it.each(all)("say what %s is called and does, with all its numbers", (id) => {
    for (const text of [words.item(id), words.aboutItem(id)]) {
      expect(text).toMatch(/\S/)
      // Nothing is left to be filled in, nor is it an id without any words.
      expect(text).not.toMatch(/[{}]|undefined|NaN|^choice\.|^aboutItem\./)
    }
  })

  it("say which room a better bed is for, and what a night in it costs more", () => {
    for (const [room, { keySlot }] of Object.entries(innWorld.guestRooms)) {
      expect(words.item(bedIdOf(room))).toContain(` ${keySlot.label}`)
      expect(words.aboutItem(bedIdOf(room))).toContain(
        `$${CONFIG.betterBed.perNight} `,
      )
    }
  })

  it("say what Sally's gum is called and does", () => {
    expect(words.item("gum")).toContain("Sally")
    expect(words.aboutExtra("gum")).not.toMatch(/[{}]|^aboutItem/)
  })

  it("name no two the same", () => {
    expect(new Set(all.map(words.item)).size).toBe(all.length)
  })
})
