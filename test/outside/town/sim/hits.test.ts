import { describe, expect, it } from "vitest"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import { TILE, type TownMap } from "@/src/outside/town/sim/place"
import { NO_INPUT } from "@/src/shared/sim/input"
import {
  at,
  FIELD,
  played,
  street,
  unhunted,
  withFighter,
  withFoe,
} from "./field"

describe("who goes out", () => {
  const down = { hearts: 0, down: { since: 0, helped: 0 } }

  it("can take one hit", () => {
    expect(street().yard.fighters.ann.hearts).toBe(1)
  })

  it("doesn't stand where the other one does", () => {
    const { ann, bob } = street(["ann", "bob"]).yard.fighters
    expect(farBetween(ann, bob)).toBeGreaterThanOrEqual(2 * YARD.fighter.radius)
  })

  it("has no more than that after somebody has helped them up", () => {
    const two = withFighter(street(["ann", "bob"]), down)
    const { x, y } = two.yard.fighters.ann
    const helps = { bob: { ...NO_INPUT, interactHeld: true } }
    const after = played(
      withFighter(two, { x, y }, "bob"),
      YARD.fighter.helpSteps + 1,
      helps,
    ).at(-1)!
    expect(after.yard.fighters.ann.down).toBeUndefined()
    expect(after.yard.fighters.ann.hearts).toBe(1)
  })
})

describe("who hunts and has got to somebody", () => {
  const { radius } = YARD.fighter
  const corner = at(30, 10)
  const wall = { kind: "wall", height: TILE, width: TILE } as const
  /** Two walls that meet there. */
  const map: TownMap = {
    ...FIELD,
    things: [
      { ...wall, ...at(20, 9), width: 11 * TILE },
      { ...wall, ...at(30, 9), height: 11 * TILE },
    ],
  }

  it.each([
    ["in the open", 4 * radius],
    ["in the corner of a room", radius],
  ])("strikes them %s", (_, off) => {
    const ann = { x: corner.x - off, y: corner.y + off }
    const { yard, night } = withFighter(street(["ann"], map), ann)
    const mind = { ...ann, wanders: 0, hunts: true, mood: "chases" } as const
    const chased = withFoe({ yard, night: unhunted(night) }, ann, {
      ...{ kind: "clay", left: 1 },
      mind: { ...mind, since: 0, at: ann, saw: 0, sure: 100 },
    })
    const after = played(chased, 200, {}, { map }).at(-1)!
    expect(after.yard.fighters.ann.hearts).toBe(0)
  })
})
