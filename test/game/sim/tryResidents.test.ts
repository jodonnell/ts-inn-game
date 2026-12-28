import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { RESIDENT_TRIALS } from "@/src/game/sim/tryResidents"
import { NO_INPUT } from "@/src/shared/sim/input"
import { innWorld } from "@/src/sim/rooms"
import { until } from "./days"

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
})
