import { describe, expect, it } from "vitest"
import { beginSpotter } from "@/src/game/sim/spotter/begin"
import { soundsIn } from "@/src/game/sim/spotter/gadgets"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import {
  GADGETS,
  gadgetAt,
  HIDES,
  KINDS,
  lootAt,
} from "@/src/game/sim/spotter/places"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { tickSpotter } from "@/src/game/sim/spotter/tick"
import type { Sense } from "@/src/outside/combat/sim/raid/state"
import type { Foe } from "@/src/outside/combat/sim/yard/state"
import { hunterOf } from "@/src/outside/town/sim/hunters"
import { blockAt } from "@/src/outside/town/sim/map/twisted"
import { reachableIn, SQUARE } from "@/src/outside/town/sim/reachable"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { NO_INPUT } from "@/src/shared/sim/input"
import type { Point } from "@/src/shared/sim/places"

const TILE = 3200
/** Too far off for the drone itself to be noticed */
const BESIDE = HUNT.bait.heard + TILE
const begun = beginSpotter({ seed: 5, players: ["p1", "p2"] })
const { map } = begun.yard
const pressed = { ...NO_INPUT, interactPressed: true }
const indexOf = (kind: string) =>
  GADGETS.findIndex((gadget) => gadget.kind === kind)
const who = (senses: Sense, at: Point): Foe => {
  const foe = hunterOf("clay", at, 0, 0)
  return { ...foe, mind: { ...foe.mind!, senses } }
}
/** The drone right over a gadget, and who hunts so far beside that. */
const over = (gadget: number, far: number): SpotterState => {
  const at = gadgetAt(map, gadget)
  // To the side where there is more room
  const x = at.x > mapOf(map).size.width / 2 ? at.x - far : at.x + far
  const it = who(KINDS[GADGETS[gadget].kind].for[0], { x, y: at.y })
  const drone = { ...begun.hunt.drone, ...at, up: 0 }
  return {
    ...begun,
    yard: { ...begun.yard, foes: { it } },
    hunt: { ...begun.hunt, drone },
  }
}
const goesTo = ({ yard }: SpotterState) => yard.foes.it.mind?.at
const near = (state: SpotterState, at: Point) =>
  Math.hypot(goesTo(state)!.x - at.x, goesTo(state)!.y - at.y) < 1

describe("what makes a noise from afar", () => {
  it("is of several kinds, each to be got to, as is all that can lie about", () => {
    expect(new Set(GADGETS.map(({ kind }) => kind)).size).toBeGreaterThan(3)
    const all = reachableIn(mapOf(map))
    const spots = [
      ...GADGETS.map((_, i) => gadgetAt(map, i)),
      ...HIDES.map((_, i) => lootAt(map, i)),
    ]
    spots.forEach((spot, i) => {
      const isReached = all.some(
        (each) => Math.hypot(each.x - spot.x, each.y - spot.y) < SQUARE,
      )
      expect([i, isReached, blockAt(map, spot) >= 0]).toEqual([i, true, true])
    })
  })

  it("draws who hunts there, if the pilot sets it off and not the walker", () => {
    for (const [gadget] of GADGETS.entries()) {
      const state = over(gadget, BESIDE)
      const at = gadgetAt(map, gadget)
      expect(near(tickSpotter(state, { p2: pressed }), at)).toBe(true)
      expect(near(tickSpotter(state, { p1: pressed }), at)).toBe(false)
    }
  })

  it("draws only who has the sense for it, and there is something for each", () => {
    const senses = ["sees", "hears", "smells"] as const
    const drawn = new Set<Sense>()
    for (const [gadget, { kind }] of GADGETS.entries())
      for (const sense of senses) {
        const state = over(gadget, BESIDE)
        const it = who(sense, state.yard.foes.it)
        const yard = { ...state.yard, foes: { it } }
        const next = tickSpotter({ ...state, yard }, { p2: pressed })
        const isDrawn = near(next, gadgetAt(map, gadget))
        const own: readonly Sense[] = KINDS[kind].for
        expect(isDrawn).toBe(own.includes(sense))
        if (isDrawn) drawn.add(sense)
      }
    expect(drawn.size).toBe(senses.length)
  })

  it("is heard only so far", () => {
    const radio = indexOf("radio")
    const far = tickSpotter(over(radio, KINDS.radio.heard + 4 * TILE), {
      p2: pressed,
    })
    expect(near(far, gadgetAt(map, radio))).toBe(false)
    expect(far.hunt.rang).toHaveProperty(GADGETS[radio].id)
  })

  it("sounds for a while, and then has to rest, each by itself", () => {
    const horn = indexOf("horn")
    const { lasts, rests } = KINDS.horn
    const rung = tickSpotter(over(horn, 8 * TILE), { p2: pressed })
    expect(soundsIn(rung)).toEqual([horn])
    expect(soundsIn({ ...rung, step: rung.step + lasts })).toEqual([])
    const again = (after: number) =>
      tickSpotter({ ...rung, step: rung.step + after }, { p2: pressed }).hunt
        .rang[GADGETS[horn].id]
    expect(again(rests - 5)).toBe(rung.hunt.rang[GADGETS[horn].id])
    expect(again(rests)).toBeGreaterThan(rung.step)
    const { drone } = over(indexOf("radio"), 0).hunt
    const elsewhere = { ...rung, hunt: { ...rung.hunt, drone } }
    expect(
      Object.keys(tickSpotter(elsewhere, { p2: pressed }).hunt.rang),
    ).toHaveLength(2)
  })

  it("keeps who hunts there while it sounds", () => {
    const alarm = indexOf("alarm")
    let state = tickSpotter(over(alarm, 3 * TILE), { p2: pressed })
    for (let i = 0; i < KINDS.alarm.lasts - 20; i += 1)
      state = tickSpotter(state, {})
    const at = gadgetAt(map, alarm)
    const { it } = state.yard.foes
    expect(Math.hypot(it.x - at.x, it.y - at.y)).toBeLessThan(5 * TILE)
  })
})
