import { eventInTown } from "@/src/game/sim/events/tryOut"
import { describe, expect, it } from "vitest"
import { BARREL, levelOf } from "@/src/game/sim/barrel"
import { portionsOf } from "@/src/game/sim/portions"
import type { WholeState } from "@/src/game/sim/state"
import { nowOf } from "@/src/game/sim/weather"
import { weatherAt } from "@/src/shared/sim/weather"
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

  it("has all that the barrel takes, by its tap", () => {
    let state: WholeState = STORE_TRIALS["town-barrel"](innWorld, options)
    expect(stateOf(state, innWorld)).not.toBeNull()
    for (const { workSteps } of config.projects.barrel.stages) {
      const { stage } = state.projects!.barrel
      state = until(
        after(state, 1, all(press)),
        ({ projects }) => projects!.barrel?.stage !== stage,
        all(holds),
        workSteps,
      )
      state = after(state, 2)
    }
    expect(state.town!.barrel).toBeDefined()
    expect(stateOf(state, innWorld)).toBe(state)
  })

  it("has it full in the rain, to be taken with a press", () => {
    const begins: WholeState = STORE_TRIALS["town-barrel-full"](
      innWorld,
      options,
    )
    expect(stateOf(begins, innWorld)).not.toBeNull()
    expect(levelOf(begins)).toBe(1)
    expect(weatherAt(begins.weather!, nowOf(begins)).strength).toBeGreaterThan(
      0,
    )
    // They also have a drink of what there is meanwhile.
    const before = portionsOf(after(begins, 1).town!, "water")
    const [id] = players
    const { town } = after(begins, 1, { [id]: press })
    expect(portionsOf(town!, "water")).toBe(before + BARREL.holds)
  })
})

it("leaves both to be built in a game that begins at an event", () => {
  const options = { seed: 5, players: ["ann"], event: "storm-in" }
  const { projects, town } = eventInTown(innWorld, options)
  for (const id of ["shelves", "barrel"] as const) {
    expect(projects?.[id]).toEqual({ stage: 0, work: 0 })
    expect(town).not.toHaveProperty(id)
  }
})
