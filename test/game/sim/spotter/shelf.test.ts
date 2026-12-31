import { expect, it } from "vitest"
import { inTown } from "@/src/game/sim/refuge/places"
import type { Refuge } from "@/src/game/sim/refuge/state"
import { NOTHING } from "@/src/game/sim/refuge/begin"
import { talkOf } from "@/src/game/sim/refuge/talk"
import { beginSpotter } from "@/src/game/sim/spotter/begin"
import { stateOf } from "@/src/game/sim/spotter/check"
import { asOne } from "@/src/game/sim/spotter/seats"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { tickSpotter } from "@/src/game/sim/spotter/tick"
import { comeHome, goOutThere } from "@/src/game/sim/spotter/trip"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import { arenasOf } from "@/src/outside/town/sim/arenas"
import { REFUGE } from "@/src/outside/town/sim/map/refuge"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { walkedFrom } from "../../../outside/town/sim/map/walking"

/* The shelf behind the counter, with all on it that the two have at home. */

const begun = beginSpotter({ seed: 5, players: ["p1", "p2"] })
const step = (state: SpotterState, input: Partial<PlayerInput>) =>
  tickSpotter(state, { p1: { ...NO_INPUT, ...input } })
const atShelf = (state: SpotterState, bag: Refuge["bag"]) => {
  const { yard, refuge } = state
  const p1 = { ...yard.fighters.p1, ...inTown(yard.map, REFUGE.shelf) }
  return step(
    {
      ...{ ...state, refuge: { ...refuge, bag } },
      yard: { ...yard, fighters: { ...yard.fighters, p1 } },
    },
    { interactPressed: true },
  )
}
const saidTo = (state: SpotterState) => talkOf(asOne(state, "p1").refuge)

it("is looked at before a trip and after it, and only looked at", () => {
  const home = comeHome(goOutThere(begun, "p1"), "home")
  for (const state of [begun, home]) {
    const looks = atShelf(state, { ...NOTHING, food: 2 })
    expect(saidTo(looks)).toMatchObject({ with: "shelf", choices: ["bye"] })
    const done = step(looks, { choice: "bye" })
    expect(saidTo(done)).toBeNull()
    expect(done.refuge.bag).toEqual(looks.refuge.bag)
  }
})

it("says so when there is nothing on it", () => {
  const some = saidTo(atShelf(begun, { ...NOTHING, wood: 1 }))
  const none = saidTo(atShelf(begun, NOTHING))
  expect(none?.line).not.toBe(some?.line)
})

it("comes over the network while one looks at it", () => {
  const looks = atShelf(begun, NOTHING)
  expect(stateOf(JSON.parse(JSON.stringify(looks)))).not.toBeNull()
})

it("can be walked up to from the cots and from the door", () => {
  const { map } = begun.yard
  const { isReached } = walkedFrom(
    arenasOf(mapOf(map)).ways,
    inTown(map, REFUGE.beside),
    YARD.fighter.radius,
  )
  for (const each of [REFUGE.inside, REFUGE.shelf, REFUGE.bench])
    expect(isReached(inTown(map, each))).toBe(true)
})
