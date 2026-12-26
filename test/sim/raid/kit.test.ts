import { describe, expect, it } from "vitest"
import { freshFighter } from "@/src/sim/yard/create"
import { isKit } from "@/src/sim/raid/check"
import {
  isEmpty,
  kitOf,
  NO_KIT,
  withKit,
  withoutKit,
  type Kit,
} from "@/src/sim/raid/kit"
import { played, quietYard, runner, withFighter } from "../yard/play"

const KIT: Kit = {
  arms: [
    { kind: "shotgun", loaded: 1 },
    { kind: "mop", loaded: 0 },
  ],
  ...{ shells: 7, nails: 0, bandages: 2 },
}
const fresh = freshFighter({ x: 0, y: 0 })

describe("what one has found to fight with", () => {
  it("is nothing at first, but the pistol is there", () => {
    expect(isEmpty(kitOf(fresh))).toBe(true)
    expect(fresh.rounds).toBeGreaterThan(0)
  })

  it("can be taken out of a player and given to one as it was", () => {
    const armed = withKit(fresh, KIT)
    expect(kitOf(armed)).toEqual(KIT)
    const bare = withoutKit(armed)
    expect(isEmpty(kitOf(bare))).toBe(true)
    // The pistol stays, with what is in it.
    expect(bare.rounds).toBe(armed.rounds)
    expect(kitOf(withKit(bare, kitOf(armed)))).toEqual(KIT)
  })

  it("is plain data that comes whole through JSON", () => {
    const sent: unknown = JSON.parse(JSON.stringify(KIT))
    expect(isKit(sent)).toBe(true)
    expect(sent).toEqual(KIT)
    expect(isKit({ ...KIT, shells: -1 })).toBe(false)
    expect(isKit({ ...KIT, arms: [KIT.arms[0], KIT.arms[0]] })).toBe(false)
  })

  it("adds up with what one has, each kind of weapon only once", () => {
    const more = withKit(withKit(fresh, KIT), KIT)
    expect(kitOf(more)).toEqual({
      ...KIT,
      // What was in the other shotgun is taken out of it.
      ...{ shells: 15, bandages: 4 },
    })
    expect(withKit(fresh, NO_KIT)).toEqual(fresh)
  })

  it("is still there for who goes down", () => {
    const yard = quietYard()
    const { x, y } = yard.fighters.ann
    const { found } = withKit(fresh, KIT)
    const [after] = played(
      {
        ...withFighter(yard, { hearts: 1, found }),
        foes: { one: runner(x + 100, y) },
      },
      1,
    )
    expect(after.fighters.ann.down).toBeDefined()
    expect(kitOf(after.fighters.ann)).toEqual(KIT)
  })
})
