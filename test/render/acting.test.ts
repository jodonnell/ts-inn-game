import { describe, expect, it } from "vitest"
import {
  armTowards,
  createActor,
  POSE_NAMES,
  poseAt,
  type Doing,
} from "@/src/render/acting"
import { BODY, standing, type Stance } from "@/src/render/stance"
import { strideOf, walkAt } from "@/src/render/stride"

const PACE = 3.75
const IDLE: Doing = {
  ...{ pose: "stand", carrying: null, isWalking: false },
  ...{ walked: 0, pace: PACE, beat: 0 },
}

/** Every number there is in how someone holds themselves. */
const numbersOf = (part: object): number[] =>
  Object.values(part).flatMap((each: number | object) =>
    typeof each === "number" ? [each] : numbersOf(each),
  )
/** How far apart two stances are, where they differ most. */
const apart = (one: Stance, other: Stance) => {
  const others = numbersOf(other)
  return Math.max(
    ...numbersOf(one).map((each, i) => Math.abs(each - others[i])),
  )
}

describe("every pose", () => {
  it.each(POSE_NAMES)("%s moves smoothly, over and over", (pose) => {
    for (let frame = 0; frame < 1200; frame += 1) {
      const now = poseAt(pose, { seconds: frame / 60, isCalm: false })
      const next = poseAt(pose, { seconds: (frame + 1) / 60, isCalm: false })
      expect(numbersOf(now).every(Number.isFinite)).toBe(true)
      expect(apart(now, next)).toBeLessThan(0.2)
    }
  })

  it.each(POSE_NAMES)("%s holds still with reduced motion", (pose) => {
    const at = (seconds: number) => poseAt(pose, { seconds, isCalm: true })
    expect(at(0.7)).toEqual(at(1.9))
  })

  it("looks different from the others", () => {
    const all = POSE_NAMES.map((pose) =>
      poseAt(pose, { seconds: 1, isCalm: true }),
    )
    all.forEach((one, i) =>
      all.slice(i + 1).forEach((other) => {
        expect(apart(one, other)).toBeGreaterThan(0.2)
      }),
    )
  })
})

it("has work go on with the hands, and talk with a gesture", () => {
  const handsOver = (pose: "work" | "talk" | "stand") => {
    const all = Array.from({ length: 300 }, (_, i) => {
      const { arms } = poseAt(pose, { seconds: i / 60, isCalm: false })
      return numbersOf(arms)
    })
    return Math.max(
      ...all[0].map((_, part) => {
        const each = all.map((numbers) => numbers[part])
        return Math.max(...each) - Math.min(...each)
      }),
    )
  }
  expect(handsOver("work")).toBeGreaterThan(0.15)
  expect(handsOver("talk")).toBeGreaterThan(0.15)
  expect(handsOver("stand")).toBe(0)
})

describe("an arm held out to a spot", () => {
  const { shoulder, arm } = BODY
  const length = arm.upper + arm.lower

  it("points there from its shoulder, as far as it is", () => {
    const ahead = armTowards("left", { x: shoulder.x, y: shoulder.y, z: 0.2 })
    expect(ahead.forward).toBeCloseTo(Math.PI / 2)
    expect(ahead.reach).toBeCloseTo(0.2 / length)
    const down = armTowards("right", { x: -shoulder.x, y: 0.5, z: 0 })
    expect(down.forward).toBeCloseTo(0)
    expect(down.out).toBeCloseTo(0)
  })

  it("is the same on both sides", () => {
    const spot = { x: 0.35, y: 0.9, z: 0.1 }
    expect(armTowards("right", { ...spot, x: -spot.x })).toEqual(
      armTowards("left", spot),
    )
    expect(armTowards("left", spot).out).toBeGreaterThan(Math.PI / 2)
  })

  it("goes no further than the arm is long", () => {
    expect(armTowards("left", { x: 2, y: 2, z: 2 }).reach).toBe(1)
  })
})

describe("someone acting", () => {
  it("is in the pose they are first seen in at once", () => {
    const stance = createActor().act({ ...IDLE, pose: "work" }, 5, false)
    expect(stance).toEqual(poseAt("work", { seconds: 5, isCalm: false }))
  })

  it("goes from one pose to the next over a short time", () => {
    const { act } = createActor()
    const before = act(IDLE, 1, true)
    const working: Doing = { ...IDLE, pose: "work" }
    const wanted = poseAt("work", { seconds: 0, isCalm: true })
    const whole = apart(before, wanted)
    expect(apart(act(working, 1.01, true), before)).toBeLessThan(whole / 4)
    const half = apart(act(working, 1.12, true), wanted)
    expect(half).toBeGreaterThan(whole / 10)
    expect(half).toBeLessThan(whole * 0.9)
    expect(act(working, 1.4, true)).toEqual(wanted)
    // And back
    expect(apart(act(IDLE, 1.41, true), wanted)).toBeLessThan(whole / 4)
    expect(act(IDLE, 1.8, true)).toEqual(before)
  })

  it("changes their mind halfway without a jump", () => {
    const { act } = createActor()
    act(IDLE, 1, true)
    act({ ...IDLE, pose: "work" }, 1.01, true)
    const halfway = act({ ...IDLE, pose: "work" }, 1.1, true)
    expect(apart(act(IDLE, 1.101, true), halfway)).toBeLessThan(0.05)
  })

  it("goes by the picture's time, however many pictures there are", () => {
    const [often, seldom] = [createActor(), createActor()]
    const talking: Doing = { ...IDLE, pose: "talk" }
    for (const { act } of [often, seldom]) {
      act(IDLE, 1, false)
      act(talking, 1.05, false)
    }
    for (let i = 1; i < 10; i += 1) often.act(talking, 1.05 + i / 100, false)
    expect(
      apart(often.act(talking, 1.15, false), seldom.act(talking, 1.15, false)),
    ).toBeCloseTo(0)
  })

  it.each([0.5, 1000])("is in the pose if time jumps to %s", (seconds) => {
    const { act } = createActor()
    act(IDLE, 100, true)
    act({ ...IDLE, pose: "work" }, 100.05, true)
    const stance = act({ ...IDLE, pose: "work" }, seconds, true)
    expect(stance).toEqual(poseAt("work", { seconds, isCalm: true }))
  })
})

describe("someone who walks", () => {
  const walking = (walked: number, more: Partial<Doing> = {}): Doing => ({
    ...{ ...IDLE, isWalking: true, walked },
    ...more,
  })

  it("has feet that go by how far they have come since they stood", () => {
    const { act } = createActor()
    act({ ...IDLE, walked: 7.3 }, 1, false)
    for (const tiles of [0.1, 0.5, 0.9, 2]) {
      const { legs } = act(walking(7.3 + tiles), 1 + tiles / PACE, false)
      const wanted = walkAt(tiles / strideOf(PACE), PACE).legs
      for (const side of ["left", "right"] as const) {
        expect(legs[side].ahead).toBeCloseTo(wanted[side].ahead)
        expect(legs[side].up).toBeCloseTo(wanted[side].up)
      }
    }
  })

  it.each(POSE_NAMES)("drops the pose %s at once", (pose) => {
    const [posed, stood] = [createActor(), createActor()]
    posed.act({ ...IDLE, pose }, 1, false)
    stood.act(IDLE, 1, false)
    expect(posed.act(walking(0.06, { pose }), 1.016, false)).toEqual(
      stood.act(walking(0.06), 1.016, false),
    )
  })

  it("comes to rest soon after they stop", () => {
    const { act } = createActor()
    act(IDLE, 1, false)
    for (let i = 1; i < 30; i += 1) act(walking(i / 16), 1 + i / 60, false)
    const last = act(walking(30 / 16), 1.5, false)
    const stopped = { ...IDLE, walked: 30 / 16 }
    expect(apart(act(stopped, 1.517, false), last)).toBeLessThan(0.15)
    expect(act(stopped, 1.9, false)).toEqual(standing())
  })
})

describe("someone who carries a key", () => {
  it.each(POSE_NAMES)("holds it up in one hand, whatever else: %s", (pose) => {
    const moments: Doing[] = [
      { ...IDLE, pose },
      { ...IDLE, isWalking: true, walked: 3.2 },
    ]
    for (const doing of moments) {
      for (const side of ["left", "right"] as const) {
        const other = side === "left" ? "right" : "left"
        const free = createActor().act(doing, 3, false)
        const { arms } = createActor().act(
          { ...doing, carrying: side },
          3,
          false,
        )
        // Higher than the shoulder, and off to the side
        expect(arms[side].out).toBeGreaterThan(Math.PI / 2)
        expect(arms[side].reach).toBeGreaterThan(0.8)
        expect(arms[other]).toEqual(free.arms[other])
      }
    }
  })

  it("lifts it, and puts it in the other hand, in a moment", () => {
    const { act } = createActor()
    const before = act(IDLE, 1, true)
    const lifted = createActor().act({ ...IDLE, carrying: "left" }, 1, true)
    const soon = act({ ...IDLE, carrying: "left" }, 1.05, true)
    expect(soon.arms.left.out).toBeGreaterThan(before.arms.left.out)
    expect(soon.arms.left.out).toBeLessThan(lifted.arms.left.out)
    expect(act({ ...IDLE, carrying: "left" }, 1.4, true)).toEqual(lifted)
    const swapped = createActor().act({ ...IDLE, carrying: "right" }, 1, true)
    act({ ...IDLE, carrying: "right" }, 1.41, true)
    expect(act({ ...IDLE, carrying: "right" }, 1.9, true)).toEqual(swapped)
  })
})
