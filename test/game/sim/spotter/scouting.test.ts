import { describe, expect, it } from "vitest"
import { PEOPLE, type PersonId } from "@/src/game/sim/refuge/state"
import type { Wishes } from "@/src/game/sim/refuge/wishes"
import { DRONE } from "@/src/game/sim/spotter/drone"
import { GADGETS, gadgetAt } from "@/src/game/sim/spotter/places"
import {
  inReach,
  isVital,
  neededIn,
  seenIn,
} from "@/src/game/sim/spotter/scouting"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { tickSpotter } from "@/src/game/sim/spotter/tick"
import type { LootId } from "@/src/outside/town/sim/place"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { NO_INPUT } from "@/src/shared/sim/input"
import { middleOf, type Point } from "@/src/shared/sim/places"
import { beginOut } from "./out"

const begun = beginOut()
const night = begun.town!.night!
const { spots } = mapOf(begun.yard.map)
const spot = spots.find(({ kind }) => kind === "suitcases")!
const pressed = { p2: { ...NO_INPUT, interactPressed: true } }
/** The drone low over it, with these two things in it. */
const over = (at: Point): SpotterState => ({
  ...begun,
  town: {
    ...begun.town!,
    night: { ...night, lies: { [spot.id]: ["bandage", "cartridges"] } },
  },
  hunt: { ...begun.hunt, drone: { ...begun.hunt.drone, ...at, up: 0 } },
})
const played = (state: SpotterState, steps: number): SpotterState =>
  steps === 0 ? state : played(tickSpotter(state, {}), steps - 1)
const start = over(middleOf(spot))
const LONG = 200

describe("searching from the drone", () => {
  it("finds one thing after another, once it is asked to", () => {
    expect(seenIn(played(start, LONG), spot.id)).toBeNull()
    const asked = tickSpotter(start, pressed)
    expect(seenIn(asked, spot.id)).toEqual({ what: [], isDone: false })
    const [some, all] = [played(asked, 25), played(asked, LONG)]
    expect(seenIn(some, spot.id)).toEqual({ what: ["bandage"], isDone: false })
    expect(seenIn(all, spot.id)).toEqual({
      what: ["bandage", "cartridges"],
      isDone: true,
    })
  })

  it("takes nothing, and leaves the walker to search it for themselves", () => {
    const done = played(tickSpotter(start, pressed), LONG)
    expect(done.town!.night!.lies).toEqual(start.town!.night!.lies)
    expect(done.town!.night!.uncovered).toEqual({})
    expect(done.town!.night!.packs).toEqual(start.town!.night!.packs)
  })

  it("stops as the drone goes away, and goes on where it was", () => {
    const some = played(tickSpotter(start, pressed), 25)
    const up = { ...some.hunt.drone, up: DRONE.top }
    const away = { ...some, hunt: { ...some.hunt, drone: up } }
    const later = played(away, LONG)
    expect(seenIn(later, spot.id)?.what).toEqual(["bandage"])
    const back = {
      ...later,
      hunt: { ...later.hunt, drone: some.hunt.drone },
    }
    expect(seenIn(played(back, LONG), spot.id)?.isDone).toBe(false)
    const again = played(tickSpotter(back, pressed), LONG)
    expect(seenIn(again, spot.id)?.isDone).toBe(true)
  })

  it("no longer shows what the walker took", () => {
    const done = played(tickSpotter(start, pressed), LONG)
    const lies = { [spot.id]: [null, "cartridges" as const] }
    const taken: SpotterState = {
      ...done,
      town: { ...done.town!, night: { ...done.town!.night!, lies } },
    }
    expect(seenIn(taken, spot.id)?.what).toEqual(["cartridges"])
  })

  it("goes by what is nearest: a thing to search, or one that makes a noise", () => {
    expect(inReach(start)).toEqual({ spot: spot.id })
    GADGETS.forEach(({ id }, i) => {
      expect(inReach(over(gadgetAt(begun.yard.map, i)))).toEqual({ gadget: id })
    })
    // Nothing is left to be found out there, and nothing rings for it.
    const done = played(tickSpotter(start, pressed), LONG)
    expect(inReach(done)?.spot).not.toBe(spot.id)
    expect(done.hunt.rang).toEqual({})
  })
})

describe("what somebody in the diner needs", () => {
  const found = (state: SpotterState, lies: readonly LootId[]) => {
    const known = { [spot.id]: { shown: lies.length, took: 0 } }
    const town = {
      ...state.town!,
      night: { ...night, lies: { [spot.id]: lies } },
    }
    return neededIn({ ...state, town, hunt: { ...state.hunt, known } }, spot.id)
  }
  const all = ["cartridges", "medicine", "battery", "tins", "wood"] as const
  /** The four ask for these, in the order of the wishes. */
  const asking = (met: readonly PersonId[] = []): SpotterState => {
    const wants = {
      ...{ mother: "medicine", son: "food" },
      ...{ mechanic: "battery", cook: "wood" },
    } as const
    const wishes = Object.fromEntries(
      PEOPLE.map((who) => [
        who,
        {
          ...{ hearts: 3, wants: wants[who] },
          ...(met.includes(who) && { met: true }),
        },
      ]),
    ) as Wishes
    return { ...begun, refuge: { ...begun.refuge, wishes } }
  }

  it("is told from all else that was found", () => {
    expect(found(asking(), all)).toEqual([
      ...["medicine", "battery", "tins", "wood"],
    ])
    expect(neededIn(begun, spot.id)).toEqual([])
  })

  it("is vital if one of it is enough, and it is rare", () => {
    expect(found(asking(), all).filter(isVital)).toEqual([
      "medicine",
      "battery",
    ])
  })

  it("is only what somebody still waits for", () => {
    expect(found(asking(["mother", "mechanic"]), all)).toEqual([
      ...["tins", "wood"],
    ])
  })
})
