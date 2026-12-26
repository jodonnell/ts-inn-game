import { describe, expect, it } from "vitest"
import { isGear } from "@/src/outside/combat/sim/raid/check"
import {
  kitOf,
  outfitted,
  roundsOf,
  TAKES,
} from "@/src/outside/combat/sim/raid/kit"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { freshFighter } from "@/src/outside/combat/sim/yard/create"

const { shotgun } = RAID.arms
const fresh = freshFighter({ x: 0, y: 0 })
const NONE = { arms: [], bandages: 0 } as const
const armed = outfitted(
  fresh,
  { arms: ["mop", "shotgun"], bandages: 2 },
  { shells: shotgun.holds + 3, nails: 5 },
)

describe("what one has to fight with", () => {
  it("is nothing at first, but the pistol is there", () => {
    expect(kitOf(fresh).arms).toEqual([])
    expect(fresh.rounds).toBeGreaterThan(0)
    expect(outfitted(fresh, NONE)).toBe(fresh)
  })

  it("is what is in the backpack, loaded with what there is for it", () => {
    const { arms, shells, nails, bandages } = kitOf(armed)
    expect(arms).toEqual([
      { kind: "mop", loaded: 0 },
      { kind: "shotgun", loaded: shotgun.holds },
    ])
    expect({ shells, nails, bandages }).toEqual({
      ...{ shells: 3, nails: 5, bandages: 2 },
    })
    expect(armed.found!.second).toBe("mop")
    expect(isGear(JSON.parse(JSON.stringify(armed.found)))).toBe(true)
  })

  it("loses no round, whatever is put away and taken again", () => {
    const all = roundsOf(armed)
    expect(all).toEqual({ shells: shotgun.holds + 3, nails: 5 })
    const without = outfitted(armed, { arms: ["mop"], bandages: 0 })
    expect(kitOf(without).arms.map(({ kind }) => kind)).toEqual(["mop"])
    expect(roundsOf(without)).toEqual(all)
    const again = outfitted(without, { arms: ["shotgun"], bandages: 0 })
    expect(roundsOf(again)).toEqual(all)
    // Rounds stay even for who has nothing to shoot them with.
    expect(roundsOf(outfitted(armed, NONE))).toEqual(all)
  })

  it("puts nothing in hand that is gone, and keeps there what isn't", () => {
    const holding = {
      ...armed,
      found: { ...armed.found!, second: "shotgun", isOut: true },
    } as const
    const kept = outfitted(holding, { arms: ["shotgun"], bandages: 0 })
    expect(kept.found).toMatchObject({ second: "shotgun", isOut: true })
    const gone = outfitted(holding, { arms: ["mop"], bandages: 0 })
    expect(gone.found!.second).toBe("mop")
    expect(gone.found!.isOut).toBeUndefined()
  })

  it("is the same thing for as long as nothing changes", () => {
    expect(outfitted(armed, { arms: ["mop", "shotgun"], bandages: 2 })).toBe(
      armed,
    )
    expect(TAKES.mop).toBeNull()
  })
})
