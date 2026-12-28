import { describe, expect, it } from "vitest"
import type { WholeState } from "@/src/game/sim/state"
import { goOut } from "@/src/game/sim/leaving"
import { tick } from "@/src/game/sim/tick"
import type { LootId } from "@/src/outside/town/sim/place"
import { innWorld } from "@/src/sim/rooms"
import { Goer, NEAT, worthOf, type Errand } from "@/scripts/count/street"
import { unhunted } from "../../outside/town/sim/field"
import { begun, withTown } from "./days"

/* The bots of the count on a trip: they fetch what they went for, by themselves, and in their minute. */

/** One trip, with nobody about, until they are in again or have fallen. */
const tripFor = (errand: Partial<Errand>, players = ["ann"], seed = 5) => {
  const all = { wants: [], freesThem: false, ...errand }
  const inn = begun(players, seed, false)
  const out = goOut(inn, inn.town!)
  let state: WholeState = {
    ...withTown(out, { night: unhunted(out.town!.night!) }),
    yard: { ...out.yard!, foes: {} },
  }
  const goers = players.map((id) => new Goer(id, NEAT))
  for (const goer of goers) goer.sets(all)
  for (let i = 0; i < 20 * 180 && state.yard; i += 1) {
    const there = goers.filter(({ id }) => state.yard!.fighters[id])
    state = tick(
      innWorld,
      state,
      Object.fromEntries(there.map((goer) => [goer.id, goer.play(state)])),
    )
  }
  return state
}
const broughtBy = ({ town }: WholeState, id = "ann") => town!.news?.[id]

describe("a bot on a trip", () => {
  it.each<LootId>(["water", "food", "burner"])("brings home %s", (what) => {
    const news = broughtBy(tripFor({ wants: [what] }))
    expect(news?.kind).toBe("home")
    expect(news?.brought).toContain(what)
  })

  it("gets fuel out of a car", () => {
    const news = broughtBy(tripFor({ wants: ["littleFuel"] }))
    expect(news?.kind).toBe("home")
    expect(news?.brought).toContain("littleFuel")
  })

  it("brings home whoever is shut in out there", () => {
    const state = tripFor({ freesThem: true })
    expect(broughtBy(state)?.kind).toBe("home")
    expect(state.town!.residents.armorer).toBeDefined()
  })

  it("rather takes what the inn can use later than what only sells", () => {
    const errand = { wants: ["water"], freesThem: false } as const
    const later = { ...errand, uses: ["wood"] } as const
    expect(worthOf(later, "water")).toBeGreaterThan(worthOf(later, "wood"))
    for (const what of ["tins", "silver", "painting", "flour"] as const)
      expect(worthOf(later, "wood")).toBeGreaterThan(worthOf(later, what))
    expect(worthOf(errand, "wood")).toBeLessThan(worthOf(errand, "silver"))
  })

  it("comes home in time, whatever it looks into on the way", () => {
    for (const seed of [5, 6, 7])
      expect(broughtBy(tripFor({}, ["ann"], seed))?.kind).toBe("home")
  })
})
