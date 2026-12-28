import { describe, expect, it } from "vitest"
import { flashAt } from "@/src/shared/render/lightning"
import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"

const PACE = { stepsPerSecond: STEPS_PER_SECOND }
const { stepsPerSecond } = PACE
/** One right outside, and one far away, with a long time between them. */
const NEAR = { step: 200, thunderAfter: 12 }
const FAR = { step: 800, thunderAfter: 78 }
const strikes = [NEAR, FAR]

/** The flash of a strike, in every picture from a second before it. */
const flashOf = ({ step }: typeof NEAR, isCalm = false) =>
  Array.from({ length: 60 * 6 }, (_, i) =>
    flashAt(strikes, step + (i / 60 - 1) * stepsPerSecond, isCalm),
  )
const inRoom = (strike: typeof NEAR, isCalm?: boolean) =>
  flashOf(strike, isCalm).map(({ room }) => room)
const inSky = (strike: typeof NEAR, isCalm?: boolean) =>
  flashOf(strike, isCalm).map(({ sky }) => sky)

/** Each time it stops getting brighter. */
const peaksOf = (light: readonly number[]) =>
  light.filter((here, i) => here > light[i - 1] && here >= light[i + 1])
/** The most it changes from one picture to the next. */
const steepestOf = (light: readonly number[]) =>
  Math.max(...light.slice(1).map((each, i) => Math.abs(each - light[i])))
/** How many seconds it lasts. */
const lengthOf = (light: readonly number[]) =>
  light.filter((each) => each > 0.01).length / 60

describe("a flash of lightning", () => {
  it("swells softly, fades slowly, and is gone in about two seconds", () => {
    const light = inRoom(NEAR)
    expect(light.slice(0, 60).every((each) => each === 0)).toBe(true)
    expect(Math.max(...light)).toBeGreaterThan(0.9)
    expect(Math.max(...light)).toBeLessThanOrEqual(1)
    expect(steepestOf(light)).toBeLessThan(0.2)
    expect(lengthOf(light)).toBeGreaterThan(0.8)
    expect(lengthOf(light)).toBeLessThan(2.5)
    expect(light.at(-1)).toBe(0)
  })

  it("has no more than one faint second glow", () => {
    const [first, second, ...more] = peaksOf(inSky(NEAR))
    expect(second).toBeLessThan(0.5 * first)
    expect(more).toEqual([])
  })

  it("lights the room when it is near, and only the sky when it is far", () => {
    expect(Math.max(...inRoom(FAR))).toBe(0)
    const far = Math.max(...inSky(FAR))
    expect(far).toBeGreaterThan(0.2)
    expect(far).toBeLessThan(0.7 * Math.max(...inSky(NEAR)))
  })

  it("never flickers, however close together strikes are set", () => {
    for (const isCalm of [false, true]) {
      for (let apart = 1; apart <= 60; apart += 1) {
        // A far one now and then, as a dimmer one could cut a brighter one off.
        const many = Array.from({ length: 8 }, (_, i) => ({
          step: 100 + i * apart,
          thunderAfter: i % 3 === 1 ? 50 : 12,
        }))
        const light = Array.from({ length: (8 * apart + 80) * 3 }, (_, i) =>
          flashAt(many, 95 + i / 3, isCalm),
        )
        for (const part of ["room", "sky"] as const) {
          const each = light.map((flash) => flash[part])
          const name = `${part}, ${apart} steps apart`
          expect(steepestOf(each), name).toBeLessThan(0.2)
          const swells = each.flatMap((here, i) =>
            here > each[i - 1] && here >= each[i + 1] ? i / 60 : [],
          )
          const inASecond = swells.map(
            (from) => swells.filter((at) => at >= from && at < from + 1).length,
          )
          expect(Math.max(...inASecond), name).toBeLessThanOrEqual(3)
        }
      }
    }
  })

  it("lights every room without power, near or far, and softly too", () => {
    const [near, far, calm] = [
      { strike: NEAR, isCalm: false },
      { strike: FAR, isCalm: false },
      { strike: FAR, isCalm: true },
    ].map(({ strike: { step }, isCalm }) =>
      Array.from(
        { length: 60 * 6 },
        (_, i) =>
          flashAt(
            ...([strikes, step + (i / 60) * stepsPerSecond, isCalm] as const),
            ...([PACE, step] as const),
          ).room,
      ),
    )
    expect(Math.max(...far)).toBeGreaterThan(0.7)
    expect(Math.max(...near)).toBeGreaterThan(Math.max(...far))
    expect(steepestOf(far)).toBeLessThan(0.2)
    expect(Math.max(...calm)).toBeGreaterThan(0.1)
    expect(Math.max(...calm)).toBeLessThan(0.4)
  })

  it("is a dim, slow glow with reduced motion", () => {
    const calm = inRoom(NEAR, true)
    expect(peaksOf(calm)).toHaveLength(1)
    expect(Math.max(...calm)).toBeGreaterThan(0.1)
    expect(Math.max(...calm)).toBeLessThan(0.35)
    expect(steepestOf(calm)).toBeLessThan(0.02)
    expect(Math.max(...inSky(NEAR, true))).toBeLessThan(0.4)
    expect(calm.at(-1)).toBe(0)
  })
})
