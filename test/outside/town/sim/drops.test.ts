import { describe, expect, it } from "vitest"
import { roundsOf } from "@/src/outside/combat/sim/raid/kit"
import { huntingAt } from "@/src/outside/combat/sim/raid/hunting"
import type { HunterKind } from "@/src/outside/combat/sim/yard/state"
import { isNight } from "@/src/outside/town/sim/check"
import { dropBeside, dropOf, type Drop } from "@/src/outside/town/sim/drops"
import { FOUND, ROUNDS } from "@/src/outside/town/sim/gives"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { packOf, whatIn, type Pack } from "@/src/outside/town/sim/packing"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { NO_INPUT } from "@/src/shared/sim/input"
import { doing } from "../../combat/sim/yard/play"
import {
  at,
  FIELD,
  played,
  street,
  withFighter,
  withFoe,
  withNight,
  type Street,
} from "./field"

/* What lies where somebody with a handgun fell. */

const PLACE = at(20, 20)
const there = withFighter(street(), PLACE)
const drop = (more: Partial<Drop> = {}): Drop => ({
  ...{ ...PLACE, what: "cartridges" },
  ...more,
})
const withDrop = (more: Partial<Drop> = {}, from: Street = there) =>
  withNight(from, { drops: { one: drop(more) } })
/** How many rounds for the pistol they have more than they went out with. */
const gained = ({ yard }: Street, id = "ann") =>
  roundsOf(yard.fighters[id]).cartridges -
  roundsOf(there.yard.fighters.ann).cartridges
const press = { ...NO_INPUT, interactPressed: true }

/** The street once ann has shot one of these who stood before her, with that id. */
const afterShot = (kind: HunterKind, id: string): Street => {
  const place = at(23, 20)
  const mind = huntingAt(place, 0)
  const more = { kind, left: 1, ready: 1000, mind }
  const begun = withFoe(there, place, more, id)
  const all = played(begun, 12, (_, step) => ({
    ann: doing({ aim: 0, ...(step === 0 && { fires: true }) }),
  }))
  expect(all.at(-1)!.yard.foes).toEqual({})
  return all.at(-1)!
}

describe("who had a handgun", () => {
  const drawn = Array.from({ length: 1000 }, (_, i) => dropOf(7, `hunter-${i}`))
  const ammo = drawn.filter((what) => what === "cartridges").length
  const other = drawn.filter((what) => what && what !== "cartridges").length

  it("drops rounds on about eight of ten times, and now and then something small", () => {
    expect(ammo / drawn.length).toBeGreaterThan(0.7)
    expect(ammo / drawn.length).toBeLessThan(0.9)
    expect(other).toBeGreaterThan(20)
    expect(other).toBeLessThan(ammo / 3)
    for (const what of drawn)
      if (what) expect(FOUND[what].size).toBeLessThanOrEqual(1)
  })

  it("leaves it lying where they fell", () => {
    const lucky = drawn.findIndex((what) => what !== null)
    const { seed } = there.yard
    const id = Array.from({ length: 50 }, (_, i) => `hunter-${i}`).find(
      (each) => dropOf(seed, each) !== null,
    )!
    expect(lucky).toBeGreaterThanOrEqual(0)
    const { night } = afterShot("glazed", id)
    const [left] = Object.values(night.drops!)
    expect(left).toEqual({ ...at(23, 20), what: dropOf(seed, id) })
    expect(isNight(JSON.parse(JSON.stringify(night)))).toBe(true)
  })

  it("is the only one who does", () => {
    for (let i = 0; i < 8; i += 1)
      expect(afterShot("clay", `hunter-${i}`).night.drops).toBeUndefined()
  })

  it("drops nothing if they were only left behind", () => {
    const map = mapOf()
    const begun = street(["ann"], map)
    const [far] = Object.values(begun.yard.foes)
    const place = map.spots.reduce((best, spot) =>
      Math.hypot(spot.x - far.x, spot.y - far.y) >
      Math.hypot(best.x - far.x, best.y - far.y)
        ? spot
        : best,
    )
    const { x, y } = place
    const [after] = played(withFighter(begun, { x, y }), 1, {}, { map })
    const ids = Object.keys(begun.yard.foes)
    expect(ids.some((id) => !after.yard.foes[id])).toBe(true)
    expect(after.night.drops).toBeUndefined()
  })
})

describe("what somebody dropped", () => {
  it("is picked up by a press beside it", () => {
    const from = withDrop({ x: PLACE.x + NIGHT.drops.reach - 100 })
    const [waits] = played(from, 1)
    expect(waits.night.drops).toEqual(from.night.drops)
    const [after] = played(from, 1, { ann: press })
    expect(gained(after)).toBe(ROUNDS.cartridges)
    expect(after.night.drops).toBeUndefined()
  })

  it("is picked up by who walks over it if it is only rounds", () => {
    const [ammo] = played(withDrop(), 1)
    expect(ammo.night.drops).toBeUndefined()
    expect(gained(ammo)).toBe(ROUNDS.cartridges)
    // They go into one's pockets, and so also with a full backpack.
    const packs = { ann: packOf(["painting", "painting"]) }
    const [full] = played(withNight(withDrop(), { packs }), 1)
    expect(gained(full)).toBe(ROUNDS.cartridges)
    expect(whatIn(full.night.packs.ann)).toEqual(whatIn(packs.ann))
    const [money] = played(withDrop({ what: "money" }), 1)
    expect(money.night.drops).toBeDefined()
  })

  it("stays there if there is no room for it, or nobody near it is up", () => {
    const full = withNight(withDrop({ what: "money" }), {
      packs: { ann: packOf(["painting", "painting"]) },
    })
    const [still] = played(full, 1, { ann: press })
    expect(still.night.drops).toEqual(full.night.drops)
    const down = withFighter(withDrop(), {
      ...{ hearts: 0, down: { since: 0, helped: 0 } },
    })
    const [lies] = played(down, 1, { ann: press })
    expect(lies.night.drops).toBeDefined()
  })

  it("doesn't keep one from a cupboard if it doesn't fit", () => {
    const [spot] = FIELD.spots
    const place = {
      x: Math.round(spot.x + spot.width / 2),
      y: spot.y + spot.height + 1000,
    }
    const from = withFighter(withDrop({ ...place, what: "money" }), place)
    const opens = (packs: Pack) =>
      played(withNight(from, { packs: { ann: packs } }), 1, { ann: press })[0]
        .night
    expect(opens([]).searches.ann).toBeUndefined()
    expect(opens([]).drops).toBeUndefined()
    const full = opens(packOf(["painting", "painting"]))
    expect(full.searches.ann?.spot).toBe(spot.id)
  })

  it("goes to one of two only", () => {
    const two = withFighter(
      withFighter(street(["ann", "bob"]), PLACE),
      PLACE,
      "bob",
    )
    const [after] = played(withDrop({}, two), 1)
    const both = gained(after, "ann") + gained(after, "bob")
    expect(both).toBe(ROUNDS.cartridges)
  })

  it("is told of to who is beside it", () => {
    const { night, yard } = withDrop()
    expect(dropBeside(night, yard.fighters.ann)).toBe("one")
    const away = { ...yard.fighters.ann, x: 0 }
    expect(dropBeside(night, away)).toBeNull()
  })
})
