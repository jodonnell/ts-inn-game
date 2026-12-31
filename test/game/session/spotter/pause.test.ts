import { expect, it } from "vitest"
import { createPause } from "@/src/game/session/spotter/pause"
import { DRONE } from "@/src/game/sim/spotter/drone"
import { GADGETS, gadgetAt } from "@/src/game/sim/spotter/places"
import { inReach } from "@/src/game/sim/spotter/scouting"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { middleOf } from "@/src/shared/sim/places"
import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"
import { beginOut } from "../../sim/spotter/out"

/* Over what can be searched, where something can be set off too once that is done. */

const begun = beginOut()
const { map } = begun.yard
const near = GADGETS.flatMap((_, i) =>
  mapOf(map).spots.map((spot) => ({
    spot,
    far: farBetween(middleOf(spot), gadgetAt(map, i)),
  })),
).toSorted((one, other) => one.far - other.far)[0].spot
const over: SpotterState = {
  ...begun,
  hunt: {
    ...begun.hunt,
    drone: { ...begun.hunt.drone, ...middleOf(near), up: DRONE.reachesFrom },
  },
}
const known = Object.fromEntries(
  mapOf(map).spots.map(({ id }) => [id, { shown: 99, took: 0 }]),
)
const later = (
  steps: number,
  hunt: Partial<SpotterState["hunt"]>,
): SpotterState => ({
  ...over,
  step: over.step + steps,
  hunt: { ...over.hunt, ...hunt },
})
const searching = later(0, { scouts: near.id })
const isDone = (steps: number) => later(steps, { scouts: null, known })

it("holds what can be set off for a moment, once a search there ends", () => {
  expect(inReach(searching)?.spot).toBe(near.id)
  expect(inReach(isDone(1))?.gadget).toBeDefined()
  const pause = createPause()
  pause.follow(searching)
  expect(pause.isOn()).toBe(false)
  pause.follow(isDone(1))
  expect(pause.isOn()).toBe(true)
  pause.follow(isDone(2))
  expect(pause.isOn()).toBe(true)
  pause.follow(isDone(3 * STEPS_PER_SECOND))
  expect(pause.isOn()).toBe(false)
})

it("holds nothing for who didn't search", () => {
  const pause = createPause()
  pause.follow(over)
  pause.follow(isDone(1))
  expect(pause.isOn()).toBe(false)
})
