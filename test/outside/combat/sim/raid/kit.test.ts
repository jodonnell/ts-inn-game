import { describe, expect, it } from "vitest"
import { isGear } from "@/src/outside/combat/sim/raid/check"
import { kitOf, outfitted, roundsOf } from "@/src/outside/combat/sim/raid/kit"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { freshFighter } from "@/src/outside/combat/sim/yard/create"

const { shotgun } = RAID.arms
const fresh = freshFighter({ x: 0, y: 0 })
const NONE = { arms: [], bandages: 0 } as const
const armed = outfitted(
  fresh,
  { arms: ["nailer", "shotgun"], bandages: 2 },
  { cartridges: 4, shells: shotgun.holds + 3, nails: 3 },
)

describe("what one has to fight with", () => {
  it("is nothing at first, but the pistol is there", () => {
    expect(kitOf(fresh).arms).toEqual([])
    expect(fresh.rounds).toBeGreaterThan(0)
    expect(outfitted(fresh, NONE)).toBe(fresh)
  })

  it("is what is in the backpack, loaded with what there is for it", () => {
    const { arms, ...others } = kitOf(armed)
    expect(arms).toEqual([
      { kind: "nailer", loaded: 3 },
      { kind: "shotgun", loaded: shotgun.holds },
    ])
    expect(others).toEqual({
      ...{ cartridges: 4, shells: 3, nails: 0, bandages: 2 },
    })
    expect(armed.found!.second).toBe("nailer")
    expect(isGear(JSON.parse(JSON.stringify(armed.found)))).toBe(true)
  })

  it("loses no round, whatever is put away and taken again", () => {
    const all = roundsOf(armed)
    expect(all).toEqual({
      ...{ shells: shotgun.holds + 3, nails: 3 },
      // With those in the pistol
      cartridges: fresh.rounds + 4,
    })
    const without = outfitted(armed, { arms: ["nailer"], bandages: 0 })
    expect(kitOf(without).arms.map(({ kind }) => kind)).toEqual(["nailer"])
    expect(roundsOf(without)).toEqual(all)
    const again = outfitted(without, { arms: ["shotgun"], bandages: 0 })
    expect(roundsOf(again)).toEqual(all)
    // Rounds stay even for who has nothing to shoot them with.
    expect(roundsOf(outfitted(armed, NONE))).toEqual(all)
  })

  it("puts nothing in hand that is gone, and keeps there what isn't", () => {
    const holding = {
      ...armed,
      loads: 3,
      found: { ...armed.found!, second: "shotgun", hand: "shotgun" },
    } as const
    const kept = outfitted(holding, { arms: ["shotgun"], bandages: 0 })
    expect(kept.found).toMatchObject({ second: "shotgun", hand: "shotgun" })
    expect(kept.loads).toBe(3)
    const gone = outfitted(holding, { arms: ["nailer"], bandages: 0 })
    expect(gone.found!.second).toBe("nailer")
    expect(gone.found).not.toHaveProperty("hand")
    expect(gone).not.toHaveProperty("loads")
    // Nor can one ask for it as the last one.
    const { found } = armed
    const had = { ...armed, found: { ...found!, last: "shotgun" } } as const
    expect(outfitted(had, NONE).found).not.toHaveProperty("last")
  })

  it("leaves the scythe in hand, whatever comes and goes", () => {
    const found = { ...armed.found!, hand: "scythe" } as const
    const without = outfitted({ ...armed, found }, NONE)
    expect(without.found).toMatchObject({ hand: "scythe" })
    expect(isGear(without.found)).toBe(true)
  })

  it("isn't let in from outside with something in hand that isn't there", () => {
    const { kit } = outfitted(armed, NONE).found!
    expect(isGear({ kit, hand: "scythe", last: "pistol" })).toBe(true)
    for (const wrong of [
      ...[{ hand: "shotgun" }, { last: "nailer" }, { second: "shotgun" }],
      ...[{ hand: "mop" }, { hand: "pistol" }],
    ])
      expect(isGear({ kit, ...wrong })).toBe(false)
  })

  it("is the same thing for as long as nothing changes", () => {
    expect(outfitted(armed, { arms: ["nailer", "shotgun"], bandages: 2 })).toBe(
      armed,
    )
  })
})
