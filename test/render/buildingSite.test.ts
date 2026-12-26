import { describe, expect, it } from "vitest"
import { createInnScene } from "@/src/render/innScene"
import { weekdayOf } from "@/src/sim/clock"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { DAY_OPENED, innWithWing, wing, WING } from "../sim/grownInn"
import { shownIn } from "../shared/render/looking"
import { still } from "./still"

describe("the place where a wing is built", () => {
  const { scene, show } = createInnScene(innWorld)
  const { site } = wing
  const inLobby = (state: GameState) => {
    const players = [{ id: "ann", place: innWorld.desk }]
    show(still({ ...state, players }), "ann")
    return shownIn(scene)
  }
  const name = `building site ${WING}`

  it("is seen from when it is bought, with the day on which it opens", () => {
    expect(site?.room).toBe("lobby")
    expect(inLobby(innWithWing(DAY_OPENED, null))).not.toContain(name)
    for (const opensOn of [DAY_OPENED + 1, DAY_OPENED + 2]) {
      const shown = inLobby(innWithWing(DAY_OPENED, opensOn))
      expect(shown).toContain(name)
      expect(shown.filter((each) => each.startsWith("opens "))).toEqual([
        `opens ${weekdayOf(opensOn)}`,
      ])
    }
  })
})
