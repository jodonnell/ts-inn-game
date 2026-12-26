import { describe, expect, it } from "vitest"
import { HOUSES } from "@/src/outside/town/sim/map/houses"
import { VAULTS } from "@/src/outside/town/sim/map/finds"
import { POSTS } from "@/src/outside/town/sim/map/posts"
import { PLAYED, playedTown } from "@/src/outside/town/sim/map/played"
import { isInPiece } from "@/src/outside/town/sim/map/places"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { TILE } from "@/src/outside/town/sim/place"
import { spotBeside } from "@/src/outside/town/sim/searching"
import { arenasOf } from "@/src/outside/town/sim/arenas"
import { along } from "@/src/outside/combat/sim/yard/geometry"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import { wayRound } from "@/src/outside/combat/sim/yard/paths"
import { street } from "../field"
import { walks } from "./walking"
import type { LootId } from "@/src/outside/town/sim/place"

/* What theMap.test.ts asks of any map isn't asked here again. */

const keeps = (what: LootId) => TOWN.spots.find(({ always }) => always === what)
const isIn = (id: string, what: LootId) => {
  const house = HOUSES.find((each) => each.id === id)!
  const { x, y } = keeps(what)!
  return isInPiece(house, { x: x / TILE, y: y / TILE })
}

describe("the town as one goes out into it at night", () => {
  it("is the one that is played", () => {
    expect(TOWN).toBe(PLAYED)
  })

  it("has all that can be searched, with every door open", () => {
    expect(playedTown.shut).toEqual([])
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
    expect(TOWN.dens).toHaveLength(POSTS.length)
    const { x, y } = TOWN.home.starts[0]
    const far = (danger: number) => {
      const all = TOWN.dens.filter((den) => den.danger === danger)
      const each = all.map((den) => Math.hypot(den.x - x, den.y - y))
      return each.reduce((sum, one) => sum + one, 0) / all.length
    }
    expect(far(4)).toBeGreaterThan(far(1))
  })

  it("has what people at the inn speak of where they say it is", () => {
    expect(isIn("chemist", "medicine")).toBe(true)
    expect(isIn("bakery", "flour")).toBe(true)
    expect(isIn("hotel", "painting")).toBe(true)
    const { x, y } = TOWN.people.baker
    const bakery = HOUSES.find(({ id }) => id === "bakery")!
    expect(isInPiece(bakery, { x: x / TILE, y: y / TILE })).toBe(true)
  })

  it("keeps the odd one where there is only one way in", () => {
    const { x, y } = keeps("trophy")!
    const at = { x: x / TILE, y: y / TILE }
    expect(VAULTS.some(({ room }) => isInPiece(room, at))).toBe(true)
  })

  it("lets one shoot over what is low, and not through walls", () => {
    const { things } = TOWN
    expect(things.some(({ kind, low }) => kind === "bench" && low)).toBe(true)
    expect(things.some(({ kind, low }) => kind === "wall" && low)).toBe(false)
  })
})
