import { describe, expect, it } from "vitest"
import type { Made } from "@/src/game/sim/refuge/making"
import { stateOf } from "@/src/game/sim/spotter/check"
import { hunterAt, type HunterId } from "@/src/game/sim/spotter/hunters"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import { isSlowShown } from "@/src/game/sim/spotter/smoke"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { tickSpotter } from "@/src/game/sim/spotter/tick"
import { comeHome } from "@/src/game/sim/spotter/trip"
import { TURN } from "@/src/outside/combat/sim/yard/geometry"
import { CROSSINGS } from "@/src/outside/town/sim/map/twisted"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { beginOut } from "./out"

/* The smoke that the walker can throw down, for who hunts to lose them. */

const TILE = 3200
const begun = beginOut()
const LANE = CROSSINGS[4]
const THROWS: PlayerInput = { ...NO_INPUT, choice: "smoke" }
/** The walker on a lane, with so many of them, and one who hunts so near that looks at them. */
const hunted = (id: HunterId, smokes = 1, far = 6): SpotterState => {
  const { p1 } = begun.yard.fighters
  const { hearts, ...rest } = p1
  void hearts
  const made: Made = { owns: [], rounds: 0, smokes }
  const at = { x: LANE.x + far * TILE, y: LANE.y }
  return {
    ...begun,
    // Nobody else comes for a long while.
    refuge: { ...begun.refuge, made, since: begun.step + 1e6 },
    yard: {
      ...begun.yard,
      fighters: { p1: { ...rest, ...LANE, hearts: 9 } },
      foes: { [id]: hunterAt(id, at, TURN / 2, begun.step) },
    },
    hunt: {
      ...{ ...begun.hunt, shiftsFrom: 1e6, slowFrom: 1e6, carFrom: 1e6 },
      ...{ traps: [], animals: [], scent: [{ ...LANE, at: begun.step }] },
      // Nothing for them to follow
      drone: { ...begun.hunt.drone, up: 700 },
    },
  }
}
const played = (state: SpotterState, steps: number, p1 = NO_INPUT) => {
  let next = state
  for (let i = 0; i < steps; i += 1) next = tickSpotter(next, { p1 })
  return next
}
const moodOf = (state: SpotterState, id: HunterId) =>
  state.yard.foes[id].mind?.mood
/** Until they are after the walker */
const chased = (id: HunterId, smokes = 1) => {
  let state = hunted(id, smokes)
  for (let i = 0; i < 100 && moodOf(state, id) !== "chases"; i += 1)
    // Whoever hears has to hear something.
    state = tickSpotter(state, {
      p1: { ...NO_INPUT, moveY: i % 2 === 0 ? 1 : -1, runs: true },
    })
  expect(moodOf(state, id)).toBe("chases")
  return state
}

describe("the smoke", () => {
  it.each(["nose", "ears", "eyes"] as const)(
    "has %s lose the walker, and not notice them in it",
    (id) => {
      let state = tickSpotter(chased(id), { p1: THROWS })
      expect(state.hunt.smoke).not.toBeNull()
      for (let i = 1; i < HUNT.smoke.lasts - 1; i += 1) {
        expect(moodOf(state, id)).toBe("hunts")
        state = tickSpotter(state, {})
      }
    },
  )

  it("is gone after a while, and hides nobody any more", () => {
    const state = played(hunted("eyes"), 1, THROWS)
    const after = played(state, HUNT.smoke.lasts)
    expect(after.hunt.smoke).toBeNull()
  })

  it("hides only who is in it", () => {
    const thrown = tickSpotter(hunted("eyes"), { p1: THROWS })
    const { smoke } = thrown.hunt
    /** Whether they are noticed with the smoke so far away. */
    const isSeen = (far: number) => {
      const hunt = { ...thrown.hunt, smoke: { ...smoke!, x: smoke!.x + far } }
      let state: SpotterState = { ...thrown, hunt }
      for (let i = 0; i < 40; i += 1) {
        state = tickSpotter(state, {})
        if (moodOf(state, "eyes") !== "hunts") return true
      }
      return false
    }
    expect(isSeen(0)).toBe(false)
    expect(isSeen(2 * HUNT.smoke.wide)).toBe(true)
  })

  it("shows the walker the slow one for half a minute, long after it is gone", () => {
    const before = hunted("eyes", 2)
    expect(isSlowShown(before)).toBe(false)
    const thrown = tickSpotter(before, { p1: THROWS })
    expect(isSlowShown(thrown)).toBe(true)
    const { step } = thrown
    expect(isSlowShown({ ...thrown, step: step + 599 })).toBe(true)
    expect(isSlowShown({ ...thrown, step: step + 600 })).toBe(false)
    expect(played(thrown, HUNT.smoke.lasts).hunt.smoke).toBeNull()
    expect(isSlowShown(played(thrown, HUNT.smoke.lasts))).toBe(true)
    // Not on the next trip
    expect(isSlowShown(comeHome(thrown, "home"))).toBe(false)
  })

  it("is used up, and nothing happens without any", () => {
    const thrown = tickSpotter(hunted("eyes", 2), { p1: THROWS })
    expect(thrown.refuge.made?.smokes).toBe(1)
    // Not another one while there is some already
    expect(tickSpotter(thrown, { p1: THROWS }).refuge.made?.smokes).toBe(1)
    const none = tickSpotter(hunted("eyes", 0), { p1: THROWS })
    expect(none.hunt.smoke).toBeNull()
    expect(none.refuge.made?.smokes).toBe(0)
  })

  it("isn't thrown by who flies", () => {
    const state = tickSpotter(hunted("eyes"), { p2: THROWS })
    expect(state.hunt.smoke).toBeNull()
  })

  it("comes home with who has some left, unless they fell", () => {
    const state = hunted("eyes", 2)
    expect(comeHome(state, "home").refuge.made?.smokes).toBe(2)
    expect(comeHome(state, "fell").refuge.made?.smokes).toBe(0)
  })

  it("leaves nothing behind in the state but itself, also over the network", () => {
    const state = tickSpotter(hunted("eyes"), { p1: THROWS })
    expect(state.yard.fighters.p1).not.toHaveProperty("hidden")
    expect(stateOf(JSON.parse(JSON.stringify(state)))).toEqual(state)
  })
})
