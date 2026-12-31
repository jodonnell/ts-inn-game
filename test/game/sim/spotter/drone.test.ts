import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/spotter/check"
import {
  beginDrone,
  DRONE,
  gadgetBy,
  stepDrone,
  zoomAt,
  type Drone,
} from "@/src/game/sim/spotter/drone"
import { FLYING, type PilotInput } from "@/src/game/sim/spotter/input"
import { GADGETS, gadgetAt } from "@/src/game/sim/spotter/places"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { tickSpotter } from "@/src/game/sim/spotter/tick"
import { NO_INPUT } from "@/src/shared/sim/input"
import { beginOut } from "./out"

const begun = beginOut()
const { map } = begun.yard
const { size, home } = mapOf(map)
const start = beginDrone(home.starts[0], true)
const flown = (
  drone: Drone,
  input: Partial<PilotInput>,
  steps: number,
): Drone =>
  steps === 0
    ? drone
    : flown(stepDrone(drone, { ...NO_INPUT, ...input }), input, steps - 1)
const far = (one: Drone, other: Drone) =>
  Math.hypot(one.x - other.x, one.y - other.y)
/** Longer than it takes over the whole map, or all the way up. */
const LONG = 600

describe("the drone", () => {
  it("hovers where it is until it is flown", () => {
    expect(flown(start, {}, 20)).toEqual(start)
  })

  it("flies as fast every way, and floats on a little when let go", () => {
    const straight = flown(start, { moveX: 1 }, 20)
    const aslant = flown(start, { moveX: 1, moveY: -1 }, 20)
    expect(straight.x).toBeGreaterThan(start.x)
    expect(far(aslant, start) / far(straight, start)).toBeCloseTo(1, 1)
    const after = flown(straight, {}, 40)
    expect(after.x).toBeGreaterThan(straight.x)
    expect(flown(after, {}, 1)).toEqual(after)
  })

  it("goes up and down, and neither into the ground nor out of sight", () => {
    const top = flown(start, { climbs: 1 }, LONG)
    const low = flown(start, { climbs: -1 }, LONG)
    expect([low.up, top.up]).toEqual([0, DRONE.top])
    expect(zoomAt(low.up)).toBeGreaterThan(zoomAt(start.up))
    expect(zoomAt(start.up)).toBeGreaterThan(zoomAt(top.up))
    // It turns round at once there, and has nothing to brake.
    expect(stepDrone(top, { ...NO_INPUT, climbs: -1 }).up).toBeLessThan(top.up)
  })

  it("goes only so high without the longer aerial, and still sees more than from low down", () => {
    const usual = flown(beginDrone(home.starts[0]), { climbs: 1 }, LONG)
    expect(usual.up).toBe(DRONE.usual)
    expect(DRONE.usual).toBeLessThan(DRONE.top)
    // High enough to be out of reach of all that it does low down
    expect(DRONE.usual).toBeGreaterThan(DRONE.reachesFrom)
  })

  it("covers more ground from high up", () => {
    const top = flown(start, { climbs: 1 }, LONG)
    const low = flown(start, { climbs: -1 }, LONG)
    expect(far(flown(top, { moveX: 1 }, 20), top)).toBeGreaterThan(
      far(flown(low, { moveX: 1 }, 20), low),
    )
  })

  it("never leaves the map", () => {
    const ends = ([1, -1] as const).map((way) =>
      flown(start, { moveX: way, moveY: way }, LONG),
    )
    for (const { x, y } of ends) {
      expect(x).toBeGreaterThanOrEqual(0)
      expect(y).toBeGreaterThanOrEqual(0)
      expect(x).toBeLessThanOrEqual(size.width)
      expect(y).toBeLessThanOrEqual(size.height)
    }
  })

  it("has a gadget within reach only right over it, and not from high up", () => {
    GADGETS.forEach(({ id }, i) => {
      const over = { ...start, ...gadgetAt(map, i), up: 0 }
      expect(gadgetBy(map, over)?.id).toBe(id)
      expect(gadgetBy(map, { ...over, up: DRONE.top })).toBeUndefined()
      const beside = { ...over, x: over.x + 2 * DRONE.reaches }
      expect(gadgetBy(map, beside)?.id).not.toBe(id)
    })
  })
})

describe("the drone in a round", () => {
  const climbing: PilotInput = { ...NO_INPUT, moveX: 1, climbs: 1 }

  it("goes by who watches, and not by who walks", () => {
    const { drone } = begun.hunt
    expect(tickSpotter(begun, { p1: climbing }).hunt.drone).toEqual(drone)
    expect(tickSpotter(begun, { p2: climbing }).hunt.drone).toEqual(
      stepDrone(drone, climbing),
    )
  })

  it("comes over the network as it is, also on its way back", () => {
    let state = begun
    for (let i = 0; i < 9; i += 1)
      state = tickSpotter(state, {
        p2: { ...climbing, moveX: -1, climbs: -1 } as PilotInput,
      })
    const sent: unknown = JSON.parse(JSON.stringify(state))
    expect(stateOf(sent)).toEqual(state)
    const { hunt } = begun
    const broken = { ...hunt, drone: { ...hunt.drone, up: DRONE.top + 1 } }
    expect(stateOf({ ...begun, hunt: broken })).toBeNull()
  })

  it("is told apart in what is sent whether one climbs", () => {
    expect(FLYING.read(climbing)).toEqual(climbing)
    expect(FLYING.read({ ...climbing, climbs: 7 })).toEqual({
      ...NO_INPUT,
      moveX: 1,
    })
    expect(FLYING.goesOn(climbing, climbing)).toBe(true)
    expect(FLYING.goesOn(climbing, { ...NO_INPUT, moveX: 1 })).toBe(false)
    const up: PilotInput = { ...NO_INPUT, climbs: 1 }
    expect(FLYING.isWalking(up)).toBe(true)
    expect(FLYING.heldOn(up)).toEqual(up)
  })
})
