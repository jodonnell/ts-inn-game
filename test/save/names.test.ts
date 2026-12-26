import { expect, it } from "vitest"
import { isReason } from "@/src/sim/check/guests"
import { CONFIG } from "@/src/sim/config"
import { DIALOGUE } from "@/src/sim/dialogue"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import { innItemsIn, itemsIn } from "@/src/sim/shop"
import { EVENTS, LINES, LOOKS, REASONS, WARES } from "./old/names"

/*
 * Players have saved games. So what those name may not go from the game, nor be called something
 * else. New events, lines and all else need nothing here.
 */

const wares: readonly string[] = [...itemsIn(CONFIG), ...innItemsIn(CONFIG)]

it.each<[string, readonly string[], (name: string) => boolean]>([
  ["line", LINES, (line) => Object.hasOwn(DIALOGUE, line)],
  ["reason for the stars", REASONS, isReason],
  ["thing that is sold", WARES, (ware) => wares.includes(ware)],
])("still has every %s that a save can name", (_, names, isThere) => {
  expect(names.filter((name) => !isThere(name))).toEqual([])
})

it("still has every event in its place, with new ones at the end", () => {
  const events = LATER_EVENTS.map(({ id }) => id)
  expect(events.slice(0, EVENTS.length)).toEqual(EVENTS)
})

it("still has every guest with a name, who looks as in a save", () => {
  const { named } = CONFIG
  const looks = Object.entries(named).map(([who, nature]) => [
    who,
    "look" in nature ? nature.look : undefined,
  ])
  expect(Object.fromEntries(looks)).toMatchObject(LOOKS)
})
