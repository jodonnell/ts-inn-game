import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { innItemsIn } from "@/src/sim/shop"
import { createWords, LOCALES } from "@/src/ui/words"

/*
 * What the shop says of each thing that the inn can buy.
 */

describe.each(LOCALES)("the words for things for the inn in %s", (locale) => {
  const words = createWords(locale)
  const all = innItemsIn(CONFIG)

  it.each(all)("say what %s is called and does, with all its numbers", (id) => {
    for (const text of [words.item(id), words.aboutItem(id)]) {
      expect(text).toMatch(/\S/)
      // Nothing is left to be filled in, nor is it an id without any words.
      expect(text).not.toMatch(/[{}]|undefined|NaN|^choice\.|^aboutItem\./)
    }
  })

  it("name no two the same", () => {
    expect(new Set(all.map(words.item)).size).toBe(all.length)
  })
})
