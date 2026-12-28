import { grown, inWing } from "../sim/grown"
import { expect, it } from "vitest"
import { humOfScrubber, pitchOfScrubber } from "@/src/game/session/scrubberEars"
import { TANK } from "@/src/game/sim/generator"
import { BATTERY } from "@/src/game/sim/scrubber"
import { goOut } from "@/src/game/sim/leaving"
import type { WholeState } from "@/src/game/sim/state"
import { WING_TRIALS } from "@/src/game/sim/tryWing"
import { innWorld } from "@/src/sim/rooms"
import { placeOf } from "@/src/sim/world"
import { after, begun, withAt, withTown } from "../sim/days"
import { withSteps } from "../sim/scrubbers"

/* How loud the scrubber hums to somebody at the inn. */

const lit = withTown(begun(), { tank: TANK.can })
const at = (state: WholeState, room: string, marker: string) =>
  humOfScrubber(
    innWorld,
    withAt(state, placeOf(innWorld.rooms, { room, marker })),
    "ann",
  )

it("is louder with each door that isn't behind one, and isn't heard far off", () => {
  const [far, hallway, closet, beside] = [
    at(lit, "manager-room", "by-bed"),
    at(lit, "hallway", "supply-closet-door"),
    at(lit, "supply-closet", "entrance"),
    at(lit, "lean-to", "entrance"),
  ]
  expect(far).toBe(0)
  expect(hallway).toBeGreaterThan(0)
  expect(closet).toBeGreaterThan(hallway)
  expect(beside).toBeGreaterThan(closet)
  expect(beside).toBeLessThanOrEqual(1)
})

it("isn't heard as far off as in the wing, once that is open", () => {
  const state = WING_TRIALS["town-wing-open"](innWorld, {
    ...{ seed: 5, players: ["ann"] },
  })
  const running = withTown(state, { tank: TANK.can })
  expect(humOfScrubber(innWorld, running, "ann")).toBe(0)
})

it("stops with the power", () => {
  const dark = after(withTown(begun(), { tank: 0 }), 1)
  expect(at(dark, "lean-to", "entrance")).toBe(0)
})

it("isn't heard in the street, nor in a game without a town", () => {
  const out = goOut(lit, lit.town!)
  expect(at(out, "lean-to", "entrance")).toBe(0)
  const { town: _, ...inn } = lit
  void _
  expect(at(inn, "lean-to", "entrance")).toBe(0)
})

it("isn't heard in a wing, which is far off", () => {
  const open = withTown(grown(20 * 60), { tank: TANK.can })
  expect(humOfScrubber(innWorld, inWing(open), "ann")).toBe(0)
})

it("goes on without power while its battery lasts, lower the less that has", () => {
  const onBattery = (battery: number) =>
    withAt(
      after(withSteps(withTown(begun(), { tank: 0, battery }), 2), 1),
      placeOf(innWorld.rooms, { room: "lean-to", marker: "entrance" }),
    )
  const [full, low, empty] = [BATTERY.runs - 1, 50, 0].map(onBattery)
  expect(humOfScrubber(innWorld, full, "ann")).toBeGreaterThan(0)
  expect(humOfScrubber(innWorld, low, "ann")).toBeGreaterThan(0)
  expect(humOfScrubber(innWorld, empty, "ann")).toBe(0)
  expect(pitchOfScrubber(lit)).toBe(1)
  expect(pitchOfScrubber(full)).toBeLessThan(1)
  expect(pitchOfScrubber(low)).toBeLessThan(pitchOfScrubber(full))
  // It keeps the pitch that it had as it stops.
  expect(pitchOfScrubber(empty)).toBeGreaterThan(0)
})
