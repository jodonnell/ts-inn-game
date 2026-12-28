import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { RESIDENT_TRIALS } from "@/src/game/sim/tryResidents"
import { STORIES } from "@/src/game/sim/stories/residents"
import { NO_INPUT } from "@/src/shared/sim/input"
import { innWorld } from "@/src/sim/rooms"
import { canBuy } from "@/src/game/sim/acts"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { isAtIt } from "@/src/game/sim/residents"
import { MADE_BY_ARMORER } from "@/src/outside/town/sim/gives"
import { RESCUED } from "@/src/outside/town/sim/place"
import { after, until } from "./days"

/* The games that begin next to what those who live at the inn are about. */

const holds = { ...NO_INPUT, interactPressed: true, interactHeld: true }

describe.each([[["ann"]], [["ann", "bob"]]])("for %j", (players) => {
  it.each([undefined, "old"] as const)(
    "has everybody beside the armorer, who can be freed at once (%s)",
    (map) => {
      const begins = RESIDENT_TRIALS["town-armorer"](innWorld, {
        ...{ seed: 5, players, ...(map && { map }) },
      })
      expect(stateOf(begins, innWorld)).not.toBeNull()
      expect(begins.town!.night!.captive).toMatchObject({
        ...{ who: "armorer", does: "waits" },
      })
      for (const id of players)
        until(
          begins,
          ({ town }) => town!.night!.captive!.does === "follows",
          { [id]: holds },
          200,
        )
    },
  )

  it("has both live at the inn, at work, and what they make at hand", () => {
    const begins = RESIDENT_TRIALS["town-residents"](innWorld, {
      ...{ seed: 5, players },
    })
    expect(stateOf(begins, innWorld)).not.toBeNull()
    for (const who of RESCUED) expect(isAtIt(begins, who, CONFIG)).toBe(true)
    expect(canBuy(begins, MADE_BY_ARMORER[0])).toBe(true)
    // A broken one, to have it mended
    for (const id of players) expect(begins.town!.people[id].blue).toBe(0)
    const later = after(begins, 200)
    expect(stateOf(later, innWorld)).not.toBeNull()
    expect(later.town!.bread?.loaves).toBeGreaterThan(0)
  })

  it.each([
    ["town-ambrose-2", "ambrose"],
    ["town-basil-2", "basil"],
  ] as const)(
    "has %s want the second thing, with the first done",
    (event, who) => {
      const begins = RESIDENT_TRIALS[event](innWorld, {
        ...{ seed: 5, players },
      })
      expect(stateOf(begins, innWorld)).not.toBeNull()
      const { step, does } = begins.town!.stories!.residents[who]!
      expect([step, does]).toEqual([1, "asks"])
      const { leaves } = STORIES[who].steps[0]
      expect(begins.town!.stories!.made).toEqual([leaves])
      // Each stands beside them, and hears it at once.
      for (const id of players) {
        const { talks } = after(begins, 1, { [id]: holds }).town!
        expect(talks[id].line).toBe(STORIES[who].steps[1].asks)
      }
    },
  )
})
