import { describe, expect, it } from "vitest"
import { createActor, type Doing } from "@/src/render/acting"
import { FEEDS_FROM, PLUNGES_FROM, PLUNGES_IN } from "@/src/render/jobPoses"
import { armTo, armTowards, type Moment } from "@/src/render/limbs"
import { POSE_NAMES, poseAt, toolAt, type PoseName } from "@/src/render/poses"
import { SEAT_TOP } from "@/src/render/bathroom"
import { Euler, Vector3 } from "three"
import {
  BODY,
  SIDES,
  standing,
  type OwnSpot,
  type Side,
  type Stance,
  HEAD,
} from "@/src/shared/render/stance"
import { strideOf, walkAt } from "@/src/shared/render/stride"
import { CONFIG } from "@/src/sim/config"

const PACE = 3.75
const IDLE: Doing = {
  ...{ pose: "stand", carrying: null, isWalking: false },
  ...{ walked: 0, pace: PACE, beat: 0, job: null, reach: null },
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

it("has jobs go on with the hands, talk with a gesture, and shivers", () => {
  const handsOver = (pose: PoseName) => {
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
  for (const pose of [
    "scrub",
    "plunge",
    "plungeBasin",
    "feedFire",
    "makeBed",
    "refill",
  ] as const) {
    expect(handsOver(pose)).toBeGreaterThan(0.15)
  }
  expect(handsOver("shiver")).toBeGreaterThan(0.02)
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
    expect(armTowards("left", spot).out).toBeGreaterThan(0.3)
  })

  it("goes no further than the arm is long", () => {
    expect(armTowards("left", { x: 2, y: 2, z: 2 }).reach).toBe(1)
  })
})

/** Where a spot of the body is once it leans: its hips are what it turns on. */
const leant = (
  { lean, twist, roll, rise }: Stance["body"],
  { x, y, z }: OwnSpot,
): OwnSpot => {
  const point = new Vector3(x, y - BODY.hip.y, z)
    .applyEuler(new Euler(lean, twist, roll, "YXZ"))
    .add({ x: 0, y: BODY.hip.y + rise, z: 0 })
  return { x: point.x, y: point.y, z: point.z }
}
/** Where the hand is. */
const handOf = ({ arms, body }: Stance, side: Side) => {
  const { forward, out, reach } = arms[side]
  const far = reach * (BODY.arm.upper + BODY.arm.lower)
  const sign = side === "left" ? 1 : -1
  return leant(body, {
    x: sign * (BODY.shoulder.x + far * Math.sin(out)),
    y: BODY.shoulder.y - far * Math.cos(out) * Math.cos(forward),
    z: far * Math.cos(out) * Math.sin(forward),
  })
}
const distance = (one: OwnSpot, other: OwnSpot) =>
  Math.hypot(one.x - other.x, one.y - other.y, one.z - other.z)

it("reaches a spot with the hand, however the body leans", () => {
  const spot = { x: 0.1, y: 0.55, z: 0.24 }
  for (const lean of [0, 0.4]) {
    const rest = standing()
    const body = { lean, twist: 0.2, roll: 0.1, rise: -0.05 }
    const arms = { ...rest.arms, left: armTo(body, "left", spot) }
    expect(
      distance(handOf({ ...rest, body, arms }, "left"), spot),
    ).toBeLessThan(0.001)
  }
})

describe("the tools of a job", () => {
  const at = (pose: PoseName, seconds: number, job?: Moment["job"]) => {
    const moment = { seconds, isCalm: false, job }
    return { stance: poseAt(pose, moment), tool: toolAt(pose, moment) }
  }
  const times = Array.from({ length: 60 }, (_, i) => i / 20)

  it("are a mop in both hands, going to and fro over the mud", () => {
    for (const [x, z] of [
      [0, 0.5],
      [0.2, 0.9],
      [-0.3, 1.2],
    ]) {
      const feet = times.map((seconds) => {
        const { stance, tool } = at("scrub", seconds, { x, z })
        if (!tool) throw new Error("There is no mop")
        const { foot, grip } = tool
        // Not further off than the patch is wide
        expect(Math.abs(foot.x - x)).toBeLessThan(0.3)
        expect(Math.abs(foot.z - z)).toBeLessThan(0.12)
        expect(foot.y).toBeLessThan(0.1)
        const way = new Vector3(grip.x, grip.y, grip.z).sub(foot)
        for (const side of SIDES) {
          const hand = new Vector3().copy(handOf(stance, side)).sub(foot)
          const off = hand.clone().projectOnVector(way).distanceTo(hand)
          expect(off, side).toBeLessThan(0.05)
          expect(hand.length()).toBeLessThan(way.length() + 0.03)
        }
        return foot.x
      })
      expect(Math.max(...feet) - Math.min(...feet)).toBeGreaterThan(0.2)
    }
  })

  it("keep to what they can reach of mud that is further", () => {
    for (const z of [-0.5, 0, 0.1, 5]) {
      const tool = at("scrub", 1, { x: 0, z }).tool
      if (!tool) throw new Error("There is no mop")
      expect(tool.foot.z).toBeGreaterThan(0.25)
      expect(tool.foot.z).toBeLessThan(1.5)
    }
  })

  it("are a plunger in both hands, going up and down in the bowl", () => {
    const spots = times.map((seconds) => {
      const job = { x: 0, z: PLUNGES_FROM }
      const { stance, tool } = at("plunge", seconds, job)
      if (!tool) throw new Error("There is no plunger")
      const { foot, grip } = tool
      // It stays over the middle of the bowl.
      expect(Math.hypot(foot.x - job.x, foot.z - job.z)).toBeLessThan(0.02)
      const way = new Vector3(grip.x, grip.y, grip.z).sub(foot)
      for (const side of SIDES) {
        const hand = new Vector3().copy(handOf(stance, side)).sub(foot)
        const off = hand.clone().projectOnVector(way).distanceTo(hand)
        expect(off, side).toBeLessThan(0.02)
        expect(hand.length()).toBeLessThan(way.length())
        expect(stance.arms[side].reach, side).toBeLessThan(1)
      }
      return { foot: foot.y, lean: stance.body.lean }
    })
    const highest = spots.toSorted((one, other) => other.foot - one.foot)[0]
    const lowest = spots.toSorted((one, other) => one.foot - other.foot)[0]
    expect(highest.foot - lowest.foot).toBeGreaterThan(0.15)
    // They put their back into it.
    expect(lowest.lean).toBeGreaterThan(highest.lean + 0.2)
  })

  /** All of one go with a plunger, in pictures this often a second. */
  const goWithPlunger = (perSecond = 60) => {
    const count = Math.round(PLUNGES_IN * perSecond)
    return Array.from({ length: count }, (_, i) => {
      const seconds = (i / count) * PLUNGES_IN
      const { stance, tool } = at("plunge", seconds, { x: 0, z: PLUNGES_FROM })
      if (!tool) throw new Error("There is no plunger")
      return { ...tool, stance }
    })
  }

  it("are a plunger that pumps, is shoved down, sticks, and pops out", () => {
    const go = goWithPlunger()
    const heights = go.map(({ foot }) => foot.y)
    const top = Math.max(...heights)
    const popped = heights.indexOf(top)
    const lows = heights.filter((height, i) => {
      const [before, after] = [heights.at(i - 1)!, heights[(i + 1) % go.length]]
      return height < before && height <= after && height < SEAT_TOP
    })
    expect(lows.length).toBeGreaterThanOrEqual(3)
    // It comes clear of the seat, but only as it pops.
    expect(top).toBeGreaterThan(SEAT_TOP + 0.05)
    const isOut = heights.map((height) => height > SEAT_TOP)
    const comesOut = isOut.filter((out, i) => out && !isOut.at(i - 1))
    expect(comesOut).toHaveLength(1)

    // They put all their weight on it, and then lean back to pull.
    const deepest = heights.indexOf(Math.min(...heights))
    expect(deepest).toBeLessThan(popped)
    const pulls = go.slice(deepest, isOut.indexOf(true))
    const leans = pulls.map(({ stance }) => stance.body.lean)
    expect(leans[0]).toBeGreaterThan(0.4)
    expect(Math.min(...leans)).toBeLessThan(0)
    // It takes them a while, and then it is out at once.
    expect(pulls.length).toBeGreaterThan(20)
    expect(popped - isOut.indexOf(true)).toBeLessThan(10)
  })

  it("are held in both hands all the while, also as it pops out", () => {
    for (const { foot, grip, stance } of goWithPlunger()) {
      const way = new Vector3().copy(grip).sub(foot)
      for (const side of SIDES) {
        const hand = new Vector3().copy(handOf(stance, side)).sub(foot)
        const off = hand.clone().projectOnVector(way).distanceTo(hand)
        expect(off, side).toBeLessThan(0.02)
        expect(stance.arms[side].reach, side).toBeLessThan(1)
      }
    }
  })

  it("are a log, which goes into the fire, and a poker to stir it, in one go", () => {
    const steps = CONFIG.fire.workSteps
    for (const hand of SIDES) {
      const spots = Array.from({ length: steps }, (_, step) => {
        const seconds = step / CONFIG.stepsPerSecond
        const moment = { seconds, isCalm: false, hand }
        const tool = toolAt("feedFire", moment)
        if (!tool) throw new Error("There is nothing in their hand")
        return { stance: poseAt("feedFire", moment), ...tool }
      })
      const logs = spots.filter(({ kind }) => kind === "log")
      const pokers = spots.filter(({ kind }) => kind === "poker")
      expect(logs.length + pokers.length).toBe(steps)
      // Each is there for a good while.
      expect(Math.min(logs.length, pokers.length)).toBeGreaterThan(steps / 4)

      // It is seen before it goes in, and then all of it does.
      expect(logs[0].foot.z).toBeLessThan(FEEDS_FROM)
      expect(Math.max(...logs.map(({ grip }) => grip.z))).toBeGreaterThan(
        FEEDS_FROM,
      )
      const isHeld = ({ kind, grip }: (typeof spots)[number]) =>
        kind === "poker" || grip.z < FEEDS_FROM - 0.49
      expect(logs.filter(isHeld).length).toBeGreaterThan(logs.length / 2)
      for (const { stance, foot, grip } of spots.filter(isHeld)) {
        const way = new Vector3().copy(grip).sub(foot)
        const held = new Vector3().copy(handOf(stance, hand)).sub(foot)
        const off = held.clone().projectOnVector(way).distanceTo(held)
        expect(off, hand).toBeLessThan(0.02)
        expect(held.length()).toBeLessThan(way.length())
        expect(stance.arms[hand].reach, hand).toBeLessThan(1)
      }
      // It goes about in the embers.
      const stirs = pokers.filter(({ foot }) => foot.z > FEEDS_FROM + 0.05)
      expect(stirs.length).toBeGreaterThan(pokers.length / 2)
      const aside = stirs.map(({ foot }) => foot.x)
      expect(Math.max(...aside) - Math.min(...aside)).toBeGreaterThan(0.1)

      for (const { stance } of spots) {
        // Crouched, with both feet on the floor
        expect(stance.body.rise).toBeLessThan(-0.1)
        for (const side of SIDES) expect(stance.legs[side].up).toBe(0)
      }
    }
  })

  it("are in no other hands", () => {
    const tools = POSE_NAMES.flatMap((pose) => {
      const tool = at(pose, 1).tool
      return tool ? [[pose, tool.kind]] : []
    })
    expect(tools).toEqual([
      ["scrub", "mop"],
      ["plunge", "plunger"],
      ["plungeBasin", "plunger"],
      ["feedFire", "log"],
      ["sweep", "duster"],
      ["repair", "hammer"],
      ["smash", "sledge"],
      ["chop", "knife"],
    ])
  })
})

it("has a hand that pours, up over the other at the coffee machine", () => {
  for (let i = 0; i < 60; i += 1) {
    const stance = poseAt("refill", { seconds: i / 20, isCalm: false })
    const [left, right] = SIDES.map((side) => handOf(stance, side))
    expect(right.y).toBeGreaterThan(left.y + 0.05)
    for (const { z } of [left, right]) expect(z).toBeGreaterThan(0.25)
  }
})

it("has hands over the quilt, which smooth it apart and together", () => {
  const wide = Array.from({ length: 60 }, (_, i) => {
    const stance = poseAt("makeBed", { seconds: i / 20, isCalm: false })
    const [left, right] = SIDES.map((side) => handOf(stance, side))
    for (const { y, z } of [left, right]) {
      expect(y).toBeGreaterThan(0.58)
      expect(y).toBeLessThan(0.72)
      expect(z).toBeGreaterThan(0.45)
    }
    return left.x - right.x
  })
  expect(Math.max(...wide) - Math.min(...wide)).toBeGreaterThan(0.2)
})

it("has someone out of breath bent over, hands on knees, and heaving", () => {
  const all = Array.from({ length: 60 }, (_, i) =>
    poseAt("puff", { seconds: i / 20, isCalm: false }),
  )
  const knee = BODY.hip.y - BODY.leg.upper
  for (const stance of all) {
    expect(stance.body.lean).toBeGreaterThan(0.6)
    expect(stance.face.open).toBeGreaterThan(0.1)
    for (const side of SIDES) {
      const { x, y, z } = handOf(stance, side)
      expect(Math.abs(Math.abs(x) - BODY.hip.x)).toBeLessThan(0.05)
      expect(Math.abs(y - knee)).toBeLessThan(0.1)
      expect(z).toBeGreaterThan(0)
    }
  }
  const leans = all.map(({ body }) => body.lean)
  expect(Math.max(...leans) - Math.min(...leans)).toBeGreaterThan(0.05)
})

it("goes from walking into running and back without a jump of the feet", () => {
  const actor = createActor()
  const fps = 60
  let walked = 0
  let before: Stance | undefined
  for (let frame = 0; frame < 4 * fps; frame += 1) {
    const pace = Math.floor(frame / fps) % 2 === 0 ? PACE : 1.6 * PACE
    walked += pace / fps
    const doing = { ...IDLE, isWalking: true, walked, pace }
    const now = actor.act(doing, frame / fps, false)
    // No foot gets further in a picture than half a step
    if (before) {
      for (const side of SIDES) {
        const [one, two] = [before, now].map(({ legs }) => legs[side].ahead)
        expect(Math.abs(two - one), `frame ${frame}`).toBeLessThan(0.15)
      }
      expect(Math.abs(now.body.lean - before.body.lean)).toBeLessThan(0.03)
    }
    before = now
  }
})

describe("a guest's feelings", () => {
  const calm = { seconds: 1, isCalm: true }
  const of = (pose: PoseName) => poseAt(pose, calm)

  it("has arms round them while they shiver, or crossed to complain", () => {
    for (const pose of ["shiver", "cross"] as const) {
      // Each hand is past the middle, on the other side.
      expect(handOf(of(pose), "left").x).toBeLessThan(-0.05)
      expect(handOf(of(pose), "right").x).toBeGreaterThan(0.05)
    }
    // One is huddled up, and the other holds their head high.
    const bent = ({ body, head }: Stance) => body.lean + head.nod
    expect(bent(of("shiver"))).toBeGreaterThan(bent(of("cross")) + 0.3)
  })

  it("has hands at the cheeks in dismay", () => {
    for (const side of SIDES) {
      const { x, y, z } = handOf(of("dismay"), side)
      expect(y).toBeGreaterThan(0.9)
      expect(Math.hypot(x, y - HEAD.y, z)).toBeGreaterThan(0.26)
    }
  })

  it("has both arms up in the air in a panic, and the mouth wide open", () => {
    for (const side of SIDES)
      expect(handOf(of("panic"), side).y).toBeGreaterThan(BODY.shoulder.y)
    expect(of("panic").face.open).toBeGreaterThan(0.8)
  })

  it("has both hands behind on their bum after a bite, and hops for it", () => {
    const heights = Array.from({ length: 20 }, (_, i) => {
      const stance = poseAt("yowch", { seconds: i / 20, isCalm: false })
      for (const side of SIDES) {
        expect(handOf(stance, side).z).toBeLessThan(-0.1)
        const above = handOf(stance, side).y - stance.legs.left.up
        expect(above).toBeLessThan(0.65)
      }
      expect(stance.face.open).toBeGreaterThan(0.7)
      return stance.legs.left.up
    })
    expect(Math.max(...heights)).toBeGreaterThan(0.1)
    expect(Math.min(...heights)).toBe(0)
    const { legs } = poseAt("yowch", { seconds: 0.1, isCalm: true })
    expect(legs.left.up).toBe(0)
  })

  it("has one hand at the ear on the phone, whether they talk or listen", () => {
    for (let seconds = 0; seconds < 5; seconds += 0.1) {
      const stance = poseAt("onPhone", { seconds, isCalm: false })
      const { x, y, z } = handOf(stance, "right")
      expect(y).toBeGreaterThan(0.9)
      expect(x).toBeLessThan(-0.2)
      expect(Math.hypot(x, y - HEAD.y, z)).toBeGreaterThan(0.26)
      expect(handOf(stance, "left").y).toBeLessThan(0.7)
    }
  })

  it("has both hands up at a start, and then one of them as a fist", () => {
    for (const side of SIDES)
      expect(handOf(of("jolt"), side).y).toBeGreaterThan(BODY.shoulder.y)
    expect(of("jolt").face.eyes).toBeGreaterThan(1.1)
    expect(handOf(of("scold"), "right").y).toBeGreaterThan(BODY.shoulder.y)
    expect(handOf(of("scold"), "left").y).toBeLessThan(BODY.shoulder.y)
    expect(of("scold").face.worry).toBeLessThan(-0.5)
    expect(of("scold").face.open).toBeGreaterThan(0.4)
  })

  it("has the head hang when they are turned away", () => {
    const { body, head } = of("slump")
    expect(body.lean + head.nod).toBeGreaterThan(0.45)
  })

  it("shows in the face", () => {
    expect(of("relief").face.smile).toBeGreaterThan(0.5)
    for (const pose of ["shiver", "dismay", "cross", "slump"] as const) {
      expect(of(pose).face.smile).toBeLessThan(-0.3)
    }
    expect(of("dismay").face.open).toBeGreaterThan(0.5)
    expect(of("cross").face.worry).toBeLessThan(-0.5)
    for (const pose of ["shiver", "dismay", "slump"] as const) {
      expect(of(pose).face.worry).toBeGreaterThan(0.5)
    }
    expect(of("stand").face).toEqual(standing().face)
  })
})

describe("someone in bed", () => {
  const of = (pose: PoseName, share = 1, seconds = 1) =>
    poseAt(pose, {
      seconds,
      isCalm: false,
      share,
    })
  /** How far up from the bed the chest is bent. */
  const leanOf = (pose: PoseName) => of(pose).body.lean

  it("sleeps with eyes shut and slow breaths until they wake", () => {
    const chests = Array.from(
      { length: 40 },
      (_, i) => of("wake", 0, i / 4).body.lean,
    )
    expect(Math.max(...chests) - Math.min(...chests)).toBeGreaterThan(0.01)
    expect(of("wake", 0).face.eyes).toBe(0)
    expect(of("wake", 1).face.eyes).toBeGreaterThan(0.6)
    // On a pillow
    expect(of("wake", 0).head.nod).toBeGreaterThan(0.2)
  })

  it("starts with wide eyes, and calls out with an open mouth", () => {
    expect(of("startle").face.eyes).toBeGreaterThan(1.1)
    expect(of("startle").body.lean).toBeGreaterThan(leanOf("wake"))
    expect(of("callOut").face.open).toBeGreaterThan(0.4)
  })

  it("comes up bit by bit: to call, on a hand, and to the edge of the bed", () => {
    expect(leanOf("callOut")).toBeGreaterThan(leanOf("wake") + 0.1)
    expect(leanOf("propUp")).toBeGreaterThan(leanOf("callOut") + 0.2)
    // They look to their left, where the nightstand is.
    expect(of("propUp").head.turn).toBeGreaterThan(0.5)
    const { body, legs } = of("perch")
    expect(body.rise).toBeLessThan(-0.05)
    for (const side of SIDES) expect(legs[side].ahead).toBeGreaterThan(0.1)
  })
})

describe("someone who takes or gives a key", () => {
  const spot = { x: 0.2, y: 0.95, z: 0.22 }
  const reaching = (share: number, more: Partial<Doing> = {}) =>
    createActor().act(
      { ...IDLE, reach: { side: "left", spot, share }, ...more },
      1,
      true,
    )

  it("has the hand there, and then as it is without", () => {
    expect(distance(handOf(reaching(1), "left"), spot)).toBeLessThan(0.02)
    expect(reaching(0)).toEqual(createActor().act(IDLE, 1, true))
    expect(reaching(1).arms.right).toEqual(reaching(0).arms.right)
    const carrying = { carrying: "left" } as const
    expect(distance(handOf(reaching(1, carrying), "left"), spot)).toBeLessThan(
      0.02,
    )
  })

  it("doesn't while they walk", () => {
    const walking = { isWalking: true, walked: 1 }
    expect(reaching(1, walking)).toEqual(reaching(0, walking))
  })
})

describe("small movements", () => {
  const rangeOf = (pose: PoseName, valueOf: (stance: Stance) => number) => {
    const values = Array.from({ length: 100 }, (_, i) =>
      valueOf(poseAt(pose, { seconds: i / 20, isCalm: false })),
    )
    return Math.max(...values) - Math.min(...values)
  }

  it("are a foot that taps in anger, and a mouth that speaks", () => {
    expect(rangeOf("cross", ({ legs }) => legs.right.toes)).toBeGreaterThan(0.2)
    expect(rangeOf("talk", ({ face }) => face.open)).toBeGreaterThan(0.4)
  })
})

describe("someone acting", () => {
  it("changes faces as smoothly as poses", () => {
    const { act } = createActor()
    act(IDLE, 1, true)
    const smileAt = (seconds: number) =>
      act({ ...IDLE, pose: "relief" }, seconds, true).face.smile
    const soon = smileAt(1.1)
    expect(soon).toBeGreaterThan(0)
    expect(soon).toBeLessThan(0.9)
    expect(smileAt(2)).toBe(1)
  })

  it("is in the pose they are first seen in at once", () => {
    const stance = createActor().act({ ...IDLE, pose: "scrub" }, 5, false)
    expect(stance).toEqual(poseAt("scrub", { seconds: 5, isCalm: false }))
  })

  it("goes from one pose to the next over a short time", () => {
    const { act } = createActor()
    const before = act(IDLE, 1, true)
    const working: Doing = { ...IDLE, pose: "scrub" }
    const wanted = poseAt("scrub", { seconds: 0, isCalm: true })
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
    act({ ...IDLE, pose: "scrub" }, 1.01, true)
    const halfway = act({ ...IDLE, pose: "scrub" }, 1.1, true)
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
    act({ ...IDLE, pose: "scrub" }, 100.05, true)
    const stance = act({ ...IDLE, pose: "scrub" }, seconds, true)
    expect(stance).toEqual(poseAt("scrub", { seconds, isCalm: true }))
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

  const DROPPED = POSE_NAMES.filter(
    (pose) => !["panic", "yowch", "aghast", "sleepwalk"].includes(pose),
  )
  it.each(DROPPED)("drops the pose %s at once", (pose) => {
    const [posed, stood] = [createActor(), createActor()]
    posed.act({ ...IDLE, pose }, 1, false)
    stood.act(IDLE, 1, false)
    expect(posed.act(walking(0.06, { pose }), 1.016, false)).toEqual(
      stood.act(walking(0.06), 1.016, false),
    )
  })

  it.each([
    ["in a panic", "panic"],
    ["aghast", "aghast"],
  ] as const)("throws up the arms and screams meanwhile, %s", (_, pose) => {
    const runs = { ...IDLE, isWalking: true, pace: 5 }
    const [panics, walks] = ([pose, "stand"] as const).map((pose) => {
      const actor = createActor()
      return Array.from({ length: 30 }, (_, i) =>
        actor.act({ ...runs, pose, walked: i / 12 }, i / 60, false),
      ).at(-1)!
    })
    expect(panics.legs).toEqual(walks.legs)
    expect(panics.face.open).toBeGreaterThan(0.8)
    for (const side of SIDES)
      expect(handOf(panics, side).y).toBeGreaterThan(BODY.shoulder.y)
  })

  it("runs on with both hands on their bum after a bite", () => {
    const { act } = createActor()
    const runs = { ...IDLE, isWalking: true, pace: 5, pose: "yowch" } as const
    const last = Array.from({ length: 30 }, (_, i) =>
      act({ ...runs, walked: i / 12 }, i / 60, false),
    ).at(-1)!
    for (const side of SIDES) expect(handOf(last, side).z).toBeLessThan(-0.1)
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
        const { x, y } = handOf({ ...standing(), arms }, side)
        expect(y).toBeGreaterThan(BODY.shoulder.y)
        expect(Math.abs(x)).toBeGreaterThan(BODY.shoulder.x + 0.1)
        expect(arms[other]).toEqual(free.arms[other])
      }
    }
  })

  it("lifts it, and puts it in the other hand, in a moment", () => {
    const { act } = createActor()
    const before = act(IDLE, 1, true)
    const lifted = createActor().act({ ...IDLE, carrying: "left" }, 1, true)
    const soon = act({ ...IDLE, carrying: "left" }, 1.05, true)
    const highOf = (stance: Stance) => handOf(stance, "left").y
    expect(highOf(soon)).toBeGreaterThan(highOf(before))
    expect(highOf(soon)).toBeLessThan(highOf(lifted))
    expect(act({ ...IDLE, carrying: "left" }, 1.4, true)).toEqual(lifted)
    const swapped = createActor().act({ ...IDLE, carrying: "right" }, 1, true)
    act({ ...IDLE, carrying: "right" }, 1.41, true)
    expect(act({ ...IDLE, carrying: "right" }, 1.9, true)).toEqual(swapped)
  })
})
