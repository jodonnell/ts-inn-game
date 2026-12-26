import { expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { allTrayIds } from "@/src/sim/cooking"
import { lyingAt } from "@/src/sim/loose"
import { FILLINGS } from "@/src/sim/recipes"
import { innWorld as world } from "@/src/sim/rooms"
import { stateOf } from "@/src/sim/check"
import { MENU } from "@/src/sim/menu"
import { placesUnderLamp } from "@/src/sim/warmer"
import type { GameState } from "@/src/sim/state"
import { readSave, writeSave } from "@/src/save/format"
import { by, inKitchen, MORNING } from "../sim/breakfastTime"
import { DAY, HOUR } from "../sim/saturday"

/*
 * All that a kitchen with everything on its menu has in the state is in a save of it.
 */

it("keeps all of a kitchen with a full menu", () => {
  const bare = inKitchen({ p1: by("pot") })
  const since = bare.step - 20
  const [one, two, three] = allTrayIds(CONFIG)
  const [under] = placesUnderLamp(world, CONFIG)
  const { traySize } = CONFIG.breakfast
  const sandwich = { sandwich: "good", fillings: FILLINGS.slice(1) } as const
  const state: GameState = {
    ...bare,
    kitchen: {
      opensOn: 1,
      menu: Object.fromEntries(MENU.map((id) => [id, 1])),
      ...{ eggs: since, bacon: since + 1, soup: since, pancakes: since },
      stage: { soup: 2, pancakes: 1 },
      ...{ served: { soup: 3 }, pressed: 5 },
    },
    trays: {
      [one]: { kind: "carried", by: "p1", since, ...sandwich },
      [two]: {
        ...lyingAt(under, traySize),
        since,
        warm: since + 9,
        soup: "good",
      },
      [three]: { ...lyingAt(by("sink"), traySize), since, ...sandwich },
    },
    guests: bare.guests.map((guest) => ({
      ...guest,
      breakfast: {
        ...{ what: ["soup", "sandwich"], fillings: FILLINGS },
        by: MORNING * DAY + 18 * HOUR,
      },
    })),
  }
  expect(stateOf(state, world)).toBe(state)
  const read = readSave(writeSave(state))
  expect(read.ok && read.state).toEqual(state)
})
