import { packOf } from "@/src/outside/town/sim/packing"
import { describe, expect, it } from "vitest"
import { FOUND } from "@/src/outside/town/sim/gives"
import { DAY } from "@/src/outside/town/sim/hours"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { TILE, type LootId } from "@/src/outside/town/sim/place"
import { hunterOf } from "@/src/outside/town/sim/hunters"
import type { Foe } from "@/src/outside/combat/sim/yard/state"
import type { Bag } from "@/src/outside/town/sim/state"
import { beginStreet, type Street } from "@/src/outside/town/sim/stepStreet"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { streetHudOf, tipOf } from "@/src/outside/town/ui/townHud"
import { siphonedShare } from "@/src/outside/town/ui/StreetHud"
import { withFighter, withNight } from "../sim/field"

/** Out in the street, on the first night. */
const out = () =>
  beginStreet(TOWN, {
    ...{ seed: 5, step: 0, places: 8, captive: "baker", owns: [] },
    players: [{ id: "ann", meals: [] }],
  })
const standingAt = (street: Street, x: number, y: number) =>
  withFighter(street, { x, y })
const seen = ({ yard, night }: Street, minute = DAY.evening) =>
  streetHudOf(TOWN, yard, { nights: 0, night }, { step: 0, minute }, "ann")
const bag: Bag = {
  ...{ x: 40 * TILE, y: 12 * TILE, owner: "ann" },
  ...{ what: ["wood"], foes: [] },
}

describe("what one is told of the keys when it is of use", () => {
  const ann = out().yard.fighters.ann
  /** Somebody right beside them who is at that. */
  const beside = (mood: "hunts" | "chases", street = out()): Street => {
    const at = { x: ann.x + 3 * TILE, y: ann.y }
    const foe = hunterOf("clay", at, 0, 0)
    const mind = { ...foe.mind!, mood, saw: 0 } as const
    const foes = { one: { ...foe, mind } as Foe }
    return { ...street, yard: { ...street.yard, foes } }
  }
  const tip = (street: Street, step = 0, nights = 1, isSeen = true) =>
    tipOf(
      street.yard,
      { nights, night: street.night },
      step,
      "ann",
      () => isSeen,
    )
  const LATER = 60 * 20

  it("is how to walk as one comes out for the first time, and not for long", () => {
    expect(tip(out())).toBe("walk")
    expect(tip(out(), LATER)).toBeNull()
    expect(tip(out(), 0, 2)).toBeNull()
  })

  it("is how to shoot once somebody comes for them, until they have", () => {
    expect(tip(beside("chases"), LATER)).toBe("shoot")
    expect(tip(beside("chases"))).toBe("shoot")
    expect(tip(beside("hunts"), LATER)).toBeNull()
    const knows = withFighter(beside("chases"), { fired: 1 })
    expect(tip(knows, LATER)).toBeNull()
  })

  it("doesn't give away who isn't seen", () => {
    expect(tip(beside("chases"), LATER, 1, false)).toBeNull()
  })
})

describe("what is over the street", () => {
  // One that somebody can stand before, to the south of it
  const spot = TOWN.spots.find(({ always }) => always === "water")!
  const beside = (street: Street) =>
    standingAt(street, spot.x + spot.width / 2, spot.y + spot.height + TILE / 2)

  it("says what E does here: nothing, or search, or free somebody", () => {
    expect(seen(out()).prompt).toBeNull()
    expect(seen(beside(out())).prompt).toBe("search")
    const { baker } = TOWN.people
    expect(seen(standingAt(out(), baker.x, baker.y + TILE)).prompt).toBe("free")
  })

  it("tells of a bag beside one, and of a backpack that nothing fits into", () => {
    const state = withNight(standingAt(out(), bag.x, bag.y), { bags: [bag] })
    expect(seen(state).prompt).toBe("fetchBag")
    const tins = Array.from({ length: 8 }, () => "tins" as const)
    expect(
      seen(withNight(state, { packs: { ann: packOf(tins) } })).prompt,
    ).toBe("bagIsFull")
  })

  it("tells of what somebody dropped, and if it doesn't fit", () => {
    const { x, y } = TOWN.home.starts[0]
    const state = withNight(standingAt(out(), x, y), {
      drops: { one: { x, y, what: "money" } },
    })
    expect(seen(state).prompt).toBe("pickUp")
    const tins = Array.from({ length: 8 }, () => "tins" as const)
    expect(
      seen(withNight(state, { packs: { ann: packOf(tins) } })).prompt,
    ).toBe("dropIsTooBig")
  })

  it("says at a pump what it is at", () => {
    const { id, noise } = TOWN.pumps![0]
    const at = standingAt(out(), noise.x, noise.y)
    const promptWith = (
      pump: Street["night"]["pump"],
      pack: readonly LootId[] = [],
    ) => seen(withNight(at, { pump, packs: { ann: packOf(pack) } })).prompt
    expect(seen(at).prompt).toBe("pump")
    const { takes } = NIGHT.pump
    expect(promptWith({ at: id, ran: 5 })).toBe("pumping")
    expect(promptWith({ at: id, ran: takes })).toBe("takeCan")
    const tins = Array.from({ length: 8 }, () => "tins" as const)
    expect(promptWith({ at: id, ran: takes }, tins)).toBe("canIsTooBig")
    expect(promptWith({ at: id, ran: takes, taken: true })).toBe("pumpIsDry")
  })

  it("says at the filler of a car with fuel that there is some, and how far one is", () => {
    const { id, cap } = TOWN.cars![0]
    const at = withNight(standingAt(out(), cap.x, cap.y), { cars: { [id]: 0 } })
    expect(seen(at).prompt).toBe("siphon")
    const tins = Array.from({ length: 8 }, () => "tins" as const)
    const full = { packs: { ann: packOf(tins) } }
    expect(seen(withNight(at, full)).prompt).toBe("smallCanIsTooBig")
    const dry = seen(withNight(at, { cars: {} })).prompt
    expect(["search", null]).toContain(dry)
  })

  it("has a bar for it over who is beside it, once some has run out", () => {
    const { id, cap } = TOWN.cars![0]
    const shareWith = (ran: number, x = cap.x) => {
      const at = standingAt(out(), x, cap.y)
      const { yard, night } = withNight(at, { cars: { [id]: ran } })
      return siphonedShare("ann")({ yard, town: { nights: 0, night } })
    }
    const { takes, reach } = NIGHT.siphon
    expect(shareWith(0)).toBeNull()
    expect(shareWith(takes / 4)).toBe(0.25)
    expect(shareWith(takes / 4, cap.x + 2 * reach)).toBeNull()
  })

  it("shows what is uncovered in what one looks into, and only how many more there are", () => {
    const state = withNight(beside(out()), {
      searches: { ann: { spot: spot.id, since: 0 } },
      lies: { [spot.id]: ["wood", null, "silver", "tins"] },
      uncovered: { [spot.id]: { shown: 3, took: 7 } },
      packs: { ann: packOf(["flour"]) },
    })
    const { open, prompt } = seen(state)
    expect(prompt).toBeNull()
    expect(open!.there).toEqual([
      { what: "wood", fits: true },
      { what: null },
      { what: "silver", fits: true },
      { isCovered: true },
    ])
    // Not what it is, but that it is being uncovered
    expect(JSON.stringify(open!.there)).not.toContain("tins")
    expect(open!.share).toBeGreaterThan(0)
    expect(open).toMatchObject({ used: FOUND.flour.size, most: 8 })
  })

  it("says how loud what one carries is, outside and beside the backpack", () => {
    const tins = Array.from({ length: 8 }, () => "tins" as const)
    const empty = seen(out())
    const full = seen(withNight(out(), { packs: { ann: packOf(tins) } }))
    expect(empty.loud.is).toBe(0)
    expect(full.loud.is).toBe(full.loud.most)
    const looking = withNight(out(), {
      packs: { ann: packOf(tins) },
      searches: { ann: { spot: spot.id, since: 0 } },
    })
    expect(seen(looking).open!.loud).toEqual(full.loud)
  })

  it("warns before it gets light", () => {
    expect(seen(out(), DAY.evening).isDawnNear).toBe(false)
    expect(seen(out(), DAY.warns + 1).isDawnNear).toBe(true)
  })
})
