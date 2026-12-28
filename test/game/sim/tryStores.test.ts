import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as config } from "@/src/game/sim/config"
import { hasToUnpack, putAllAway } from "@/src/game/sim/storeroom"
import { STORE_TRIALS } from "@/src/game/sim/tryStores"
import { SHELVES } from "@/src/outside/town/sim/numbers"
import { NO_INPUT } from "@/src/shared/sim/input"
import { innWorld } from "@/src/sim/rooms"
import { after, until } from "./days"

/* The games that begin at what is built for the storeroom. */

const press = { ...NO_INPUT, interactPressed: true, interactHeld: true }
const holds = { ...NO_INPUT, interactHeld: true }

describe.each([[["ann"]], [["ann", "bob"]]])("for %j", (players) => {
  const options = { seed: 5, players }
  const all = (input: typeof press) =>
    Object.fromEntries(players.map((id) => [id, input]))

  it("has a full chest, and all that its shelves take", () => {
    const begins = STORE_TRIALS["town-shelves"](innWorld, options)
    expect(stateOf(begins, innWorld)).not.toBeNull()
    for (const id of players) {
      expect(hasToUnpack(begins.town!, id)).toBe(true)
      expect(putAllAway(begins.town!, id)).toBe(begins.town)
    }
    let state = begins
    const { stages } = config.projects.shelves
    for (const [i, { workSteps }] of stages.entries()) {
      state = until(
        after(state, 1, all(press)),
        ({ town }) => town!.shelves === i + 1,
        all(holds),
        workSteps,
      )
      expect(stateOf(state, innWorld)).toBe(state)
      state = after(state, 2)
    }
    expect(state.town!.shelves).toBe(SHELVES.most)
    const town = players.reduce(putAllAway, state.town!)
    for (const id of players) expect(hasToUnpack(town, id)).toBe(false)
  })
})
