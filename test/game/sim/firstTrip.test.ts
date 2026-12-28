import { describe, expect, it } from "vitest"
import { goOut } from "@/src/game/sim/leaving"
import { firstTripInTown } from "@/src/game/sim/begin"
import { stateOf } from "@/src/game/sim/check"
import type { WholeState } from "@/src/game/sim/state"
import { packOf, whatIn } from "@/src/outside/town/sim/packing"
import { DAY } from "@/src/outside/town/sim/hours"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { middleOf } from "@/src/shared/sim/places"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { nightMinute } from "@/src/game/sim/stepTown"
import { stepsIn } from "@/src/sim/clock"
import { innWorld } from "@/src/sim/rooms"
import { after, atTime, until, withTown } from "./days"

/* The first trip as a part of a whole game: how it begins, and what comes home of it. */

const trip = (players: readonly string[]) =>
  firstTripInTown(innWorld, { seed: 5, players })
const isHome = ({ yard }: WholeState) => yard === undefined

/** With this player in the inn's door, and a can of fuel in their backpack. */
const inDoor = (state: WholeState, id: string): WholeState => {
  const { night } = state.town!
  const { fighters } = state.yard!
  const own = { ...fighters[id], ...middleOf(TOWN.home.door) }
  const packs = { ...night!.packs, [id]: packOf(["littleFuel"]) }
  return {
    ...withTown(state, { night: { ...night!, packs } }),
    yard: { ...state.yard!, fighters: { ...fighters, [id]: own } },
  }
}

describe.each([[["ann"]], [["ann", "bob"]]])("the first trip of %j", (all) => {
  const begun = trip(all)
  const last = all.at(-1)!

  it("begins out there, as a whole game", () => {
    expect(begun.yard!.arena).toBe("street")
    expect(Object.keys(begun.yard!.fighters)).toEqual(all)
    expect(stateOf(begun, innWorld)).not.toBeNull()
  })

  it("ends at home, with the fuel", () => {
    const home = until(inDoor(begun, last), isHome, {}, 40)
    expect(home.town!.news![last]).toMatchObject({
      ...{ kind: "home", brought: ["littleFuel"] },
    })
    expect(whatIn(home.town!.packs[last])).toEqual(["littleFuel"])
    expect(home.town!.night).toBeUndefined()
    expect(stateOf(home, innWorld)).not.toBeNull()
  })

  it("has the evening stand still, for nobody to see it get light", () => {
    const late = { ...begun, step: begun.step + stepsIn(8 * 60, TOWN_CONFIG) }
    expect(nightMinute(late, TOWN_CONFIG)).toBe(nightMinute(begun, TOWN_CONFIG))
  })

  it("isn't over because it gets light", () => {
    const late = atTime(begun, DAY.dawn - 1)
    const later = after(late, 40)
    expect(isHome(later)).toBe(false)
    expect(isHome(until(inDoor(later, last), isHome, {}, 40))).toBe(true)
  })

  /** What there is of the inn alone. */
  const innOf = ({ step: _, yard: __, town, ...inn }: WholeState) => {
    void [_, __]
    return { inn, stock: town!.stock, tank: town!.tank }
  }

  it("has the inn stand still", () => {
    const later = after(begun, 200)
    expect(innOf(later)).toEqual(innOf(begun))
    expect(nightMinute(later, TOWN_CONFIG)).toBe(DAY.evening)
    expect(later.town!.night!.spent).toEqual({})
  })

  it("comes home a moment after it began, however long it took, and all goes on from there", () => {
    const back = until(inDoor(after(begun, 900), last), isHome, {}, 40)
    expect(back.step).toBe(begun.step + 1)
    expect(back.guests).toEqual(begun.guests)
    expect(back.players.map(({ inBed }) => inBed)).toEqual(
      all.map(() => undefined),
    )
    expect(back.town!.news![last].at).toBe(back.step)
    expect(stateOf(back, innWorld)).not.toBeNull()
    const later = after(back, 50)
    expect(later.step).toBe(back.step + 50)
    expect(stateOf(later, innWorld)).not.toBeNull()
  })

  it("leaves other cars with fuel for the next trip of that day, but not its own", () => {
    const [own] = Object.keys(begun.town!.night!.cars!)
    const { night } = begun.town!
    const emptied = withTown(begun, { night: { ...night!, cars: {} } })
    const home = until(inDoor(emptied, last), isHome, {}, 40)
    const { cars } = goOut(home, home.town!).town!.night!
    expect(Object.keys(cars!).length).toBeGreaterThan(0)
    expect(cars).not.toHaveProperty(own)
  })
})
