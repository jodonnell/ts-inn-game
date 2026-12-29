import { describe, expect, it } from "vitest"
import { beginSpotter } from "@/src/game/sim/spotter/begin"
import { DRONE } from "@/src/game/sim/spotter/drone"
import { hunterAt, type HunterId } from "@/src/game/sim/spotter/hunters"
import { GADGETS, gadgetAt } from "@/src/game/sim/spotter/places"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { tickSpotter } from "@/src/game/sim/spotter/tick"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { CROSSINGS } from "@/src/outside/town/sim/map/twisted"
import { NO_INPUT } from "@/src/shared/sim/input"

const TILE = 3200
const begun = beginSpotter({ seed: 5, players: ["p1", "p2"] })
const from = CROSSINGS[4]
const EAST = 0
/** One who hunts on a lane and looks along it, the drone so far that way, and the walker too, if they are there. */
const near = (
  id: HunterId,
  far: number,
  { up = 0, way = EAST, walker = null as number | null, players = 2 } = {},
): SpotterState => {
  const p1 = begun.yard.fighters.p1
  const at = (by: number) => ({ x: from.x + by * TILE, y: from.y })
  return {
    ...begun,
    players: begun.players.slice(0, players),
    yard: {
      ...begun.yard,
      foes: { [id]: hunterAt(id, from, way, 0) },
      fighters: { p1: walker === null ? p1 : { ...p1, ...at(walker) } },
    },
    hunt: {
      ...{ ...begun.hunt, shiftsFrom: 1e6 },
      drone: { ...begun.hunt.drone, ...at(far), up },
    },
  }
}
const played = (state: SpotterState, steps: number): SpotterState =>
  steps === 0 ? state : played(tickSpotter(state, { p2: NO_INPUT }), steps - 1)
/** Whether they are right under the drone after a while. */
const follows = (id: HunterId, state: SpotterState) => {
  const { yard, hunt } = played(state, 60)
  return farBetween(yard.foes[id], hunt.drone) < 2.5 * TILE
}

describe("the drone as bait", () => {
  it("is followed by who hears it and by who sees it, but not by the nose", () => {
    expect(follows("ears", near("ears", 8))).toBe(true)
    expect(follows("eyes", near("eyes", 8))).toBe(true)
    expect(follows("nose", near("nose", 8))).toBe(false)
  })

  it("is heard from any side, and seen only from before", () => {
    const behind = { way: 2048 }
    expect(follows("ears", near("ears", 8, behind))).toBe(true)
    const { yard } = tickSpotter(near("eyes", 8, behind), {})
    expect(yard.foes.eyes.mind?.keen).toBeUndefined()
  })

  it("is noticed neither from high up nor from far away", () => {
    for (const id of ["ears", "eyes"] as const)
      for (const state of [
        near(id, 8, { up: DRONE.top }),
        near(id, 25),
        // Without a pilot there is none.
        near(id, 8, { players: 1 }),
      ])
        expect(tickSpotter(state, {}).yard.foes[id].mind?.keen).toBeUndefined()
  })

  it("is let be for the walker", () => {
    // The drone is behind them, and nearer than who walks before them.
    const state = near("eyes", 4, { walker: 6 })
    const seen = played(state, 40)
    const { mind } = seen.yard.foes.eyes
    expect(["chases", "seeks"]).toContain(mind?.mood)
    expect(mind?.keen).toBeUndefined()
    let loud = near("ears", -6, { walker: 6 })
    const runs = { ...NO_INPUT, moveX: 1 as const, runs: true as const }
    for (let i = 0; i < 5; i += 1) loud = tickSpotter(loud, { p1: runs })
    expect(loud.yard.foes.ears.mind?.mood).toBe("chases")
  })

  it("is let be for what it has set off", () => {
    const state = near("ears", 8)
    const { hunt, step } = state
    const rings = { ...state, hunt: { ...hunt, rang: { station: step + 1 } } }
    const next = played(rings, 5)
    expect(next.yard.foes.ears.mind?.at).toEqual(
      gadgetAt(
        state.yard.map,
        GADGETS.findIndex(({ id }) => id === "station"),
      ),
    )
  })
})
