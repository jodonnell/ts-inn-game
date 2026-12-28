import { describe, expect, it } from "vitest"
import { afternoonInTown, nightInTown } from "@/src/game/sim/begin"
import { stateOf } from "@/src/game/sim/check"
import { firstMorning } from "@/src/game/sim/firstMorning"
import { openingInTown, SKIP_OPENING } from "@/src/game/sim/opening"
import type { WholeState } from "@/src/game/sim/state"
import { tick } from "@/src/game/sim/tick"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { momentOf } from "@/src/shared/sim/state"
import { isPowerOut } from "@/src/sim/power"
import { innWorld } from "@/src/sim/rooms"
import { after } from "./days"

/* What a new game with a town opens with, until the first morning: see opening.ts. */

const SEED = 5
const begin = (players: readonly string[]) =>
  openingInTown(innWorld, { seed: SEED, players })
const alone = begin(["ann"])
const together = begin(["ann", "bob"])

const asking = { ...NO_INPUT, choice: SKIP_OPENING }
const step = (state: WholeState, inputs: Inputs) =>
  tick(innWorld, state, inputs)

describe.each([
  ["ann", alone],
  ["ann and bob", together],
])("the opening for %s", (_, begun) => {
  it("is a whole game, in an inn without power", () => {
    expect(begun.town!.opening).toBeDefined()
    expect(isPowerOut(begun)).toBe(true)
    expect(stateOf(begun, innWorld)).not.toBeNull()
    expect(stateOf(after(begun, 200), innWorld)).not.toBeNull()
  })

  it("comes before the first morning", () => {
    const { players } = begun
    const morning = firstMorning(innWorld, {
      ...{ seed: SEED, players: players.map(({ id }) => id) },
    })
    expect(begun.step).toBeLessThan(morning.step)
  })

  it("has nobody come, go or call, however long it takes", () => {
    const later = after(begun, 1500)
    expect(later.guests).toEqual(begun.guests)
    expect(later.phone).toEqual(begun.phone)
  })
})

describe("skipping the opening", () => {
  it("leads to the first morning at once, for who plays alone", () => {
    const morning = step(after(alone, 30), { ann: asking })
    expect(morning).toEqual(
      firstMorning(innWorld, { seed: SEED, players: ["ann"] }),
    )
    expect(morning.town).not.toHaveProperty("opening")
  })

  it("takes both of two, who needn't ask at once", () => {
    const one = step(together, { ann: asking })
    expect(one.town!.opening!.skips).toEqual(["ann"])
    expect(stateOf(one, innWorld)).not.toBeNull()
    const still = step(after(one, 40), { ann: asking })
    expect(still.town!.opening!.skips).toEqual(["ann"])
    const both = step(still, { bob: asking })
    expect(both).toEqual(
      firstMorning(innWorld, { seed: SEED, players: ["ann", "bob"] }),
    )
  })

  it("doesn't wait for who has left", () => {
    const away = { ...NO_INPUT, away: "forGood" as const }
    const one = step(together, { ann: asking, bob: away })
    expect(one.town).not.toHaveProperty("opening")
  })

  it("never has the moment go back, however late it is", () => {
    const late = { ...alone, ahead: 1_000_000 }
    const morning = step(late, { ann: asking })
    expect(momentOf(morning)).toBeGreaterThan(momentOf(late))
    expect(stateOf(morning, innWorld)).not.toBeNull()
  })
})

it("is in no other way to begin", () => {
  const options = { seed: SEED, players: ["ann"] }
  for (const state of [
    afternoonInTown(innWorld, options),
    nightInTown(innWorld, options),
    firstMorning(innWorld, options),
  ])
    expect(state.town).not.toHaveProperty("opening")
})
