import { describe, expect, it } from "vitest"
import { SIDES, standing } from "@/src/shared/render/stance"
import { strideOf, walkAt } from "@/src/shared/render/stride"

/** How fast players and guests walk, in tiles a second. */
const PACES = [3.75, 2.5]

/** Someone's feet after so many tiles, `x` being how far along the way each is. */
const feetAt = (walked: number, pace: number, isCalm = false) => {
  const { legs } = walkAt(walked / strideOf(pace), pace, isCalm)
  return SIDES.map((side) => ({
    along: walked + legs[side].ahead,
    up: legs[side].up,
  }))
}

describe.each(PACES)("walking %s tiles a second", (pace) => {
  const stride = strideOf(pace)

  it.each([false, true])("never slides a foot on the floor", (isCalm) => {
    const small = stride / 400
    let planted = 0
    for (let i = 0; i < 400; i += 1) {
      const before = feetAt(i * small, pace, isCalm)
      const after = feetAt((i + 1) * small, pace, isCalm)
      before.forEach(({ along, up }, side) => {
        if (up > 0 || after[side].up > 0) return
        planted += 1
        expect(after[side].along).toBeCloseTo(along, 6)
      })
    }
    expect(planted).toBeGreaterThan(200)
  })

  it("takes a step with each foot in turn, as long as the other's", () => {
    for (const share of [0, 0.1, 0.3, 0.45]) {
      const one = walkAt(share, pace).legs
      const next = walkAt(share + 0.5, pace).legs
      expect(next.left).toEqual({
        ahead: expect.closeTo(one.right.ahead, 6),
        up: expect.closeTo(one.right.up, 6),
        toes: expect.closeTo(one.right.toes, 6),
      })
    }
  })

  it("starts from where one stands, with both feet under the body", () => {
    const { legs } = walkAt(0, pace)
    for (const side of SIDES) expect(legs[side].ahead).toBeCloseTo(0)
  })

  it("swings each arm with the leg on the other side", () => {
    const { arms, legs } = walkAt(0.25, pace)
    expect(Math.abs(legs.left.ahead - legs.right.ahead)).toBeGreaterThan(0.2)
    expect(Math.sign(arms.left.forward - arms.right.forward)).toBe(
      Math.sign(legs.right.ahead - legs.left.ahead),
    )
  })

  it("is calmer with reduced motion, but no less of a walk", () => {
    const shares = Array.from({ length: 40 }, (_, i) => i / 40)
    const spread = (of: (share: number) => number) => {
      const all = shares.map(of)
      return Math.max(...all) - Math.min(...all)
    }
    for (const part of ["rise", "lean", "twist", "roll"] as const) {
      expect(
        spread((share) => walkAt(share, pace, true).body[part]),
      ).toBeCloseTo(0)
    }
    expect(spread((share) => walkAt(share, pace).body.rise)).toBeGreaterThan(
      0.02,
    )
    const swing = (isCalm: boolean) =>
      spread((share) => walkAt(share, pace, isCalm).arms.left.forward)
    expect(swing(true)).toBeLessThan(swing(false) / 1.5)
    expect(swing(true)).toBeGreaterThan(0.1)
  })
})

it("takes longer strides at a quicker pace", () => {
  expect(strideOf(3.75)).toBeGreaterThan(strideOf(2.5) * 1.2)
})

it("stands with both feet flat on the floor, and arms by the sides", () => {
  const { legs, arms, body } = standing()
  for (const side of SIDES) {
    expect(legs[side]).toEqual({ ahead: 0, up: 0, toes: 0 })
    expect(Math.abs(arms[side].forward)).toBeLessThan(0.3)
  }
  expect(body.rise).toBe(0)
})
