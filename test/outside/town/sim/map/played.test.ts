import { describe, expect, it } from "vitest"
import { mapOf, playedTownOf } from "@/src/outside/town/sim/theMap"
import { spotBeside } from "@/src/outside/town/sim/searching"
import { ROADSIDE } from "@/src/outside/town/sim/map/roadside"
import { arenasOf } from "@/src/outside/town/sim/arenas"
import { along } from "@/src/outside/combat/sim/yard/geometry"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import { wayRound } from "@/src/outside/combat/sim/yard/paths"
import { street } from "../field"
import { walks } from "./walking"

const [TOWN, playedTown] = [mapOf(), playedTownOf()]

/* What theMap.test.ts asks of any map isn't asked here again. */

describe("the town as one goes out into it", () => {
  it("has all that can be searched", () => {
    expect(TOWN.spots.map(({ id }) => id)).toEqual(
      playedTown.finds.map(({ id }) => id),
    )
  })

  it("lets each be searched from where one stands to look", () => {
    const { ann } = street(["ann"], TOWN).yard.fighters
    const night = { lies: {}, uncovered: {} }
    for (const [i, { id, from }] of playedTown.finds.entries()) {
      const map = { ...TOWN, spots: [TOWN.spots[i]] }
      expect.soft(spotBeside(map, night, { ...ann, ...from })?.id, id).toBe(id)
    }
  })

  it("lets nobody hide where who is after them finds no way to", () => {
    const { ways } = arenasOf(TOWN)
    const { radius } = YARD.fighter
    const [start] = TOWN.home.starts
    for (const { id, from } of playedTown.finds) {
      const steps = walks(
        ...([ways, start, from] as const),
        (now) => along(wayRound(ways, now, from, radius), YARD.fighter.speed),
        ...([radius, 1500] as const),
      )
      expect.soft(steps, id).not.toBeNull()
    }
  })

  it("has everybody who stands about, and worse ones further away", () => {
    expect(TOWN.dens).toHaveLength(ROADSIDE.posts.length)
    const { x, y } = TOWN.home.starts[0]
    const far = (danger: number) => {
      const all = TOWN.dens.filter((den) => den.danger === danger)
      const each = all.map((den) => Math.hypot(den.x - x, den.y - y))
      return each.reduce((sum, one) => sum + one, 0) / all.length
    }
    const worst = Math.max(...TOWN.dens.map(({ danger }) => danger))
    expect(far(worst)).toBeGreaterThan(far(1))
  })

  it("lets one shoot over what is low, and not through walls", () => {
    const { things } = TOWN
    expect(things.some(({ kind, low }) => kind === "bench" && low)).toBe(true)
    expect(things.some(({ kind, low }) => kind === "wall" && low)).toBe(false)
  })
})
