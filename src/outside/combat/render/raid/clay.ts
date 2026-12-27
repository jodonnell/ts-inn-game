import {
  Bone,
  BufferAttribute,
  Color,
  Group,
  Matrix4,
  SphereGeometry,
  Sphere,
  Vector3,
  type BufferGeometry,
  type Material,
} from "three"
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js"
import type { Foe } from "@/src/outside/combat/sim/yard/state"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { bendable } from "@/src/shared/render/bendable"
import { makeReady, SHADED } from "@/src/shared/render/readyMesh"
import {
  cover,
  join,
  paint,
  rod,
  type Corner3,
} from "@/src/shared/render/shapes"
import { makeFading } from "./dither"

/*
 * One of clay: something on all fours, and on two more besides, that somebody has pressed
 * together in a hurry and not looked at again. Their thumbs are still to be seen in it. It
 * has its own joints, which no person has. Ahead is z, up is y, and lengths are in tiles.
 */

/** Wet, and darker where it is pressed in */
const WET = 0x8a4630
const PRESSED = 0x1c0b08
const DRY = 0xb98062

/* ---- Its joints ---- */

type Limb = Readonly<{
  /** Where it begins, from the middle of the back. */
  from: Corner3
  /** Where its hand is as it stands. */
  to: readonly [x: number, z: number]
  /** From the shoulder to the elbow, and on to the wrist. */
  upper: number
  lower: number
  thick: number
  /** When in a stride it is put down, from 0 to 1. */
  when: number
}>

/** How high its back is as it stands. */
const BACK = 0.36
/** No two are alike, and the last two are where none should be. */
const LIMBS: readonly Limb[] = [
  {
    ...{ from: [0.17, 0.03, 0.3], to: [0.42, 0.52], when: 0 },
    ...{ upper: 0.42, lower: 0.46, thick: 0.074 },
  },
  {
    ...{ from: [-0.18, 0.02, 0.27], to: [-0.38, 0.6], when: 0.14 },
    ...{ upper: 0.48, lower: 0.5, thick: 0.066 },
  },
  {
    ...{ from: [0.15, 0, -0.27], to: [0.4, -0.42], when: 0.5 },
    ...{ upper: 0.38, lower: 0.42, thick: 0.08 },
  },
  {
    ...{ from: [-0.16, 0, -0.29], to: [-0.44, -0.36], when: 0.62 },
    ...{ upper: 0.4, lower: 0.42, thick: 0.084 },
  },
  {
    ...{ from: [0.12, 0.09, 0.02], to: [0.58, 0.1], when: 0.3 },
    ...{ upper: 0.44, lower: 0.44, thick: 0.05 },
  },
  {
    ...{ from: [-0.12, 0.1, -0.06], to: [-0.6, 0.06], when: 0.82 },
    ...{ upper: 0.36, lower: 0.48, thick: 0.046 },
  },
]
/** The hips, the chest, the head, and then two for each limb. */
const [HIPS, CHEST, HEAD] = [0, 1, 2]
const FIRST = 3
const COUNT = FIRST + 2 * LIMBS.length

/* ---- Its shape ---- */

/** The shape with each of its corners at one of the joints, or between two of them. */
const goWith = (
  shape: BufferGeometry,
  one: number,
  other = one,
  shareOf: (at: Vector3) => number = () => 0,
) => {
  const places = shape.getAttribute("position")
  const joints = new Uint8Array(places.count * 4)
  const weights = new Float32Array(places.count * 4)
  const at = new Vector3()
  for (let i = 0; i < places.count; i += 1) {
    const share = shareOf(at.fromBufferAttribute(places, i))
    joints.set([one, other], i * 4)
    weights.set([1 - share, share], i * 4)
  }
  return shape
    .setAttribute("skinIndex", new BufferAttribute(joints, 4))
    .setAttribute("skinWeight", new BufferAttribute(weights, 4))
}

/** Where a thumb was: which way from the middle, and how wide and deep. */
type Print = readonly [way: Corner3, wide: number, deep: number]

/** Uneven all over, by this much, and the same every time. */
const unevenAt = ({ x, y, z }: Vector3, seed: number) =>
  Math.sin(x * 5.1 + seed) * Math.cos(z * 4.3 - seed * 2) * 0.55 +
  Math.sin(y * 7.7 + z * 6.1 + seed * 3) * 0.3 +
  Math.sin(x * 13 + y * 11 - z * 9 + seed) * 0.15

/** A lump of it, with prints in it whose lines are to be seen. */
const pressedLump = (
  at: Corner3,
  size: Corner3,
  seed: number,
  prints: readonly Print[],
  sides = 42,
) => {
  const ball = new SphereGeometry(1, sides, Math.round(sides * 0.7))
  ball.deleteAttribute("uv").deleteAttribute("normal")
  const round = mergeVertices(ball)
  ball.dispose()
  const places = round.getAttribute("position")
  const { count } = places
  const colors = new Float32Array(count * 3)
  const [wet, dark, dry] = [WET, PRESSED, DRY].map((each) => new Color(each))
  const all = prints.map(([way, wide, deep]) => ({
    ...{ way: new Vector3(...way).normalize(), wide, deep },
  }))
  const way = new Vector3()
  const color = new Color()
  for (let i = 0; i < count; i += 1) {
    way.fromBufferAttribute(places, i).normalize()
    const uneven = unevenAt(way, seed)
    let far = 1 + 0.13 * uneven
    color.copy(wet).lerp(dry, Math.max(0, uneven) * 0.75)
    for (const { way: to, wide, deep } of all) {
      const off = way.angleTo(to) / wide
      if (off > 1.35) continue
      // Pushed in, with a rim of what had to go somewhere
      const dent = off < 1 ? Math.cos((off * Math.PI) / 2) : 0
      const rim = Math.max(0, 1 - Math.abs(off - 1.08) / 0.27)
      far += 0.4 * deep * rim - deep * dent
      const line = 0.5 + 0.5 * Math.cos(off * Math.PI * 4.4)
      color.lerp(
        dark,
        dent * (0.2 + 0.75 * line) + (deep > 0.35 ? 0.3 * dent : 0),
      )
    }
    places.setXYZ(i, ...way.multiplyScalar(far).toArray())
    color.toArray(colors, i * 3)
  }
  round.scale(...size).translate(...at)
  round.computeVertexNormals()
  round.setAttribute("color", new BufferAttribute(colors, 3))
  const shape = round.toNonIndexed()
  round.dispose()
  shape.setAttribute(
    "surface",
    new BufferAttribute(
      new Float32Array(shape.getAttribute("position").count * 4),
      4,
    ),
  )
  return cover(shape, "plain", 0.55)
}

/** A limb that hangs straight down from its shoulder, rolled between two hands. */
const limbShape = (
  { from: [x, up, z], upper, lower, thick }: Limb,
  i: number,
) => {
  const joint = FIRST + 2 * i
  const top = BACK + up
  const elbow = top - upper
  const wrist = elbow - lower
  const sides = 11
  const rings = 15
  const long = upper + lower
  const roll = new SphereGeometry(1, sides, rings)
  const places = roll.getAttribute("position")
  const at = new Vector3()
  for (let corner = 0; corner < places.count; corner += 1) {
    at.fromBufferAttribute(places, corner)
    const down = (1 - at.y) / 2
    const round = Math.hypot(at.x, at.z) || 1
    // Thick above, knotted at the elbow, thin at the wrist, and squeezed here and there
    const knot = Math.exp(-(((down * long - upper) / 0.07) ** 2))
    const wide =
      thick *
      Math.min(1, round * 2.4) *
      (1.25 - 0.62 * down + 0.42 * knot + 0.16 * Math.sin(down * 21 + i * 2))
    places.setXYZ(
      corner,
      x + (at.x / round) * wide,
      top + 0.03 - down * (long + 0.05),
      z + (at.z / round) * wide * 1.12,
    )
  }
  roll.computeVertexNormals()
  const arm = cover(paint(roll, WET), "plain", 0.5)
  const colors = arm.getAttribute("color")
  const [wet, dark] = [new Color(WET), new Color(PRESSED)]
  const shades = new Color()
  const rolled = arm.getAttribute("position")
  for (let corner = 0; corner < colors.count; corner += 1) {
    const down = (top - rolled.getY(corner)) / long
    const by = 0.16 + 0.22 * Math.sin(down * 21 + i * 2 + Math.PI) + 0.25 * down
    shades.copy(wet).lerp(dark, Math.max(0, by))
    colors.setXYZ(corner, shades.r, shades.g, shades.b)
  }
  const bent = goWith(arm, joint, joint + 1, ({ y }) =>
    Math.min(1, Math.max(0, (elbow + 0.05 - y) / 0.1)),
  )
  // What was left over is stuck on where it bends.
  const knob = goWith(
    pressedLump(
      ...([
        [x, elbow, z],
        [thick * 1.45, thick * 1.5, thick * 1.5],
      ] as const),
      ...([i * 3.1, [[[Math.sign(x), 0.5, 0.4], 0.7, 0.3]], 14] as const),
    ),
    joint + 1,
  )
  // The hand lies flat as the arm comes down to it slantwise: fingers all round, too long
  const many = i < 4 ? 5 : 3
  const fingers = Array.from({ length: many }, (_, finger) => {
    const turn = ((finger - (many - 1) / 2) / many) * 4.1 + i * 0.4
    const [aside, ahead] = [Math.sin(turn), Math.cos(turn)]
    const reach = 0.15 + 0.045 * ((finger * 7 + i * 3) % 4)
    return rod(
      [
        [x, wrist + 0.05, z],
        [x + aside * reach * 0.5, wrist + 0.035, z + ahead * reach * 0.5],
        [x + aside * reach, wrist, z + ahead * reach],
      ],
      0.021,
      finger % 2 ? 0x74392a : 0x8a4834,
      5,
    )
  })
  return [
    bent,
    knob,
    ...fingers.map((each) => goWith(cover(each, "plain", 0.5), joint + 1)),
  ]
}

const NECK: Corner3 = [0.02, BACK + 0.02, 0.4]
/** How far ahead of its neck the head is. */
const LONG = 0.3

const clayShape = () => {
  const [x, y, z] = NECK
  const hips = pressedLump([0, BACK, -0.2], [0.23, 0.18, 0.27], 1.3, [
    [[0.5, 0.9, -0.3], 0.62, 0.24],
    [[-0.6, 0.7, 0.2], 0.55, 0.22],
    [[0.1, 0.4, -1], 0.5, 0.2],
  ])
  const chest = pressedLump(
    [0.01, BACK + 0.03, 0.17],
    [0.27, 0.21, 0.29],
    4.1,
    [
      [[0.45, 1, 0.25], 0.55, 0.24],
      [[-0.35, 1, -0.2], 0.6, 0.26],
      [[-0.9, 0.5, 0.5], 0.5, 0.2],
      [[0.9, 0.35, -0.2], 0.45, 0.2],
    ],
  )
  const neck = rod(
    [
      [x, y - 0.02, z - 0.18],
      [x - 0.03, y + 0.05, z],
      [x, y + 0.02, z + 0.14],
      [x, y, z + LONG - 0.05],
    ],
    0.085,
    0x8f4c36,
  )
  // No face: only where somebody has begun one, and pressed too hard.
  const head = pressedLump(
    [x, y + 0.02, z + LONG],
    [0.19, 0.165, 0.23],
    7.7,
    [
      [[0.52, 0.72, 0.42], 0.47, 0.44],
      [[-0.42, 0.86, 0.22], 0.36, 0.38],
      [[-0.02, 0.28, 1], 0.42, 0.5],
      [[-0.75, 0.2, 0.6], 0.26, 0.3],
    ],
    48,
  )
  return join([
    goWith(hips, HIPS, CHEST, (at) => Math.max(0, Math.min(0.6, at.z + 0.1))),
    goWith(chest, CHEST),
    goWith(cover(neck, "plain", 0.5), CHEST, HEAD, (at) =>
      Math.min(1, Math.max(0, (at.z - z + 0.08) / 0.22)),
    ),
    goWith(head, HEAD),
    ...LIMBS.flatMap(limbShape),
  ])
}

/* ---- How it moves ---- */

const clamp = (value: number) => Math.min(1, Math.max(0, value))
const eased = (share: number) => {
  const t = clamp(share)
  return t * t * (3 - 2 * t)
}
const mix = (from: number, to: number, share: number) =>
  from + (to - from) * share

/** How it holds itself: where its back is, and each of its hands. */
type Hold = {
  up: number
  ahead: number
  /** Down at the front, over to a side, and the back bent up in the middle. */
  pitch: number
  roll: number
  arch: number
  /** From 0 to 1: how flat on the ground its elbows are. */
  flat: number
  head: { turn: number; nod: number; tilt: number }
  hands: { x: number; y: number; z: number }[]
}

const still = (): Hold => ({
  ...{ up: BACK, ahead: 0, pitch: 0, roll: 0, arch: 0, flat: 0 },
  head: { turn: 0, nod: 0.12, tilt: 0 },
  hands: LIMBS.map(({ to: [x, z] }) => ({ x, y: 0, z })),
})

/** How far it comes in one stride, at so many tiles a second. */
export const strideOfClay = (pace: number) => 0.55 + 0.19 * pace

const DOWN = 0.56
/** On its way: creeping, or at a gallop, by how many strides it has come. */
const goes = (strides: number, pace: number): Hold => {
  const hold = still()
  const quick = clamp((pace - 2.5) / 3.5)
  const turn = strides * 2 * Math.PI
  const reach = (strideOfClay(pace) * DOWN) / 2
  hold.hands.forEach((hand, i) => {
    const { when } = LIMBS[i]
    // As it creeps, each goes at a time of its own. At a gallop the front and the back do.
    const own = mix(when * 1.7 + (i % 2) * 0.5, when, quick)
    const at = (((strides - own) % 1) + 1) % 1
    const far = Math.min(0.42, reach)
    if (at < DOWN) hand.z += far * (1 - (2 * at) / DOWN)
    else {
      const share = (at - DOWN) / (1 - DOWN)
      hand.z += far * (2 * eased(share) - 1)
      hand.y = Math.sin(Math.PI * share) * mix(0.13, 0.3, quick)
      hand.x *= 1 + 0.18 * Math.sin(Math.PI * share)
    }
  })
  const beat = Math.sin(turn - 0.6)
  hold.up = BACK + mix(-0.05, 0.04, quick) + 0.075 * quick * beat
  hold.pitch = mix(0.05, 0.2 * Math.cos(turn), quick)
  hold.arch = mix(0.1, 0.34 * Math.sin(turn + 0.8), quick)
  hold.roll = mix(0.1, 0.05, quick) * Math.sin(turn)
  hold.head = {
    turn: 0.34 * (1 - quick) * Math.sin(turn * 0.5),
    nod: mix(0.4, -0.1 - 0.16 * beat, quick),
    tilt: mix(0.25, 0.1, quick) * Math.sin(turn * 0.5 + 1),
  }
  return hold
}

/** It holds still, up on its front hands, and the head goes on in jerks. */
const looks = (now: number, who: number): Hold => {
  const hold = still()
  const slot = Math.floor(now / 7 + who)
  const jerk = eased(((now / 7 + who) % 1) * 4)
  const to = (each: number) => Math.sin(each * 2.4) * 0.9
  hold.pitch = -0.24
  hold.up = BACK + 0.06
  hold.head = {
    turn: mix(to(slot - 1), to(slot), jerk),
    nod: -0.1,
    tilt: 0.6 * mix(Math.sin(slot * 1.7 - 1.7), Math.sin(slot * 1.7), jerk),
  }
  // One hand is off the ground, and forgotten there.
  hold.hands[4].y = 0.34 + 0.02 * Math.sin(now * 0.3)
  hold.hands[4].z += 0.16
  return hold
}

/** It draws all of itself in, and opens what it has of arms above: the sign. */
const gathers = (share: number, now: number): Hold => {
  const hold = still()
  const by = eased(share * 1.6)
  const shakes = 0.02 * by * Math.sin(now * 5.3)
  hold.up = BACK - 0.1 * by
  hold.ahead = -0.18 * by
  hold.pitch = -0.36 * by
  hold.arch = 0.5 * by
  hold.roll = shakes * 2
  hold.head = { turn: shakes * 4, nod: -0.4 * by, tilt: 0.5 * by }
  hold.hands.forEach((hand, i) => {
    if (i < 2) hand.z -= 0.26 * by
    else if (i < 4) hand.z += 0.2 * by
    else {
      hand.y = 0.82 * by
      hand.x *= 1 - 0.25 * by
      hand.z += 0.12 * by
    }
    hand.x += shakes
  })
  return hold
}

/** In the air, as long as it can be. */
const lunges = (share: number): Hold => {
  const hold = still()
  const out = eased(share * 4)
  const lands = eased((share - 0.72) / 0.28)
  hold.up = BACK + 0.36 * Math.sin(Math.PI * clamp(share * 1.05)) * (1 - lands)
  hold.up = Math.max(hold.up, BACK - 0.04)
  hold.pitch = mix(-0.26, 0.22, share)
  hold.arch = -0.2
  hold.head = { turn: 0, nod: -0.24, tilt: 0.2 }
  hold.hands.forEach((hand, i) => {
    const off = hold.up - BACK
    if (i < 2) {
      hand.z += 0.34 * out
      hand.x *= 0.72
      hand.y = off + 0.2 * out * (1 - lands)
    } else if (i < 4) {
      hand.z -= 0.36 * out * (1 - 0.6 * lands)
      hand.x *= 0.7
      hand.y = off * 0.9 + 0.1 * out * (1 - lands)
    } else {
      hand.z += 0.52 * out
      hand.x *= 0.8
      hand.y = off + 0.36 * out * (1 - 0.7 * lands)
    }
  })
  return hold
}

/** On its belly with all limbs out, until it has sorted them. */
const sprawls = (share: number, now: number): Hold => {
  const hold = still()
  const flat = eased(share * 7) * (1 - eased((share - 0.62) / 0.38))
  const shakes = Math.sin(now * 2.6) * 0.06 * flat
  hold.up = mix(BACK, 0.16, flat)
  hold.pitch = 0.1 * flat
  hold.roll = 0.22 * flat + shakes
  hold.arch = -0.14 * flat
  hold.flat = flat
  hold.head = { turn: 0.7 * flat + shakes * 3, nod: 0.1, tilt: 0.7 * flat }
  hold.hands.forEach((hand, i) => {
    hand.x *= 1 + 0.62 * flat
    hand.z *= 1 + 0.45 * flat
    if (share < 0.62)
      hand.y = Math.max(0, Math.sin(now * 1.3 + i * 2.1)) * 0.1 * flat
  })
  return hold
}

const AT_REST = new Vector3(0, -1, 0)

const createOne = (shape: BufferGeometry, material: Material) => {
  const fade = makeFading(material)
  const bones = Array.from({ length: COUNT }, () => new Bone())
  // As the shape was made: all limbs hang straight down.
  bones[HIPS].position.set(0, BACK, -0.2)
  bones[CHEST].position.set(0, BACK, 0)
  bones[HEAD].position.set(...NECK)
  LIMBS.forEach(({ from: [x, up, z], upper }, i) => {
    bones[FIRST + 2 * i].position.set(x, BACK + up, z)
    bones[FIRST + 2 * i + 1].position.set(x, BACK + up - upper, z)
  })
  const { mesh, dispose } = bendable(
    ...([shape, material, { all: bones, roots: bones }] as const),
    new Sphere(new Vector3(0, 0.4, 0), 1.9),
  )
  const root = new Group()
  root.add(makeReady(mesh, "clay", SHADED))
  root.visible = false

  const back = new Matrix4()
  const shoulder = new Vector3()
  const hand = new Vector3()
  const way = new Vector3()
  const pole = new Vector3()
  const elbow = new Vector3()

  const hold = ({ up, ahead, pitch, roll, arch, flat, head, hands }: Hold) => {
    const [hips, chest, skull] = [bones[HIPS], bones[CHEST], bones[HEAD]]
    chest.position.set(0, up + 0.12 * arch, ahead)
    chest.rotation.set(pitch + arch * 0.5, 0, roll)
    chest.updateMatrix()
    hips.position
      .set(0, 0, -0.2)
      .applyAxisAngle(way.set(1, 0, 0), pitch - arch * 0.7)
      .add(chest.position)
    hips.rotation.set(pitch - arch * 0.6, 0, roll * 0.6)
    hips.updateMatrix()
    skull.position
      .set(NECK[0], NECK[1] - BACK, NECK[2])
      .applyMatrix4(chest.matrix)
    skull.rotation.set(pitch * 0.3 + head.nod, head.turn, head.tilt, "YXZ")
    LIMBS.forEach(({ from: [x, high, z], upper, lower }, i) => {
      const isBehind = z < -0.1
      back.copy(isBehind ? hips.matrix : chest.matrix)
      shoulder.set(x, high, isBehind ? z + 0.2 : z).applyMatrix4(back)
      const { x: hx, y: hy, z: hz } = hands[i]
      hand.set(hx, hy + 0.055, hz + ahead * 0.4)
      way.copy(hand).sub(shoulder)
      const far = Math.min(way.length(), (upper + lower) * 0.995)
      way.normalize()
      // Elbows are above its back, and stick out: no animal has them there.
      pole.set(
        Math.sign(x) * (0.75 - 0.2 * flat),
        1 - 0.85 * flat,
        (isBehind ? -1 : 0.6) * (0.3 + flat),
      )
      pole.addScaledVector(way, -pole.dot(way)).normalize()
      const along = (upper ** 2 - lower ** 2 + far ** 2) / (2 * far)
      const off = Math.sqrt(Math.max(0, upper ** 2 - along ** 2))
      elbow
        .copy(shoulder)
        .addScaledVector(way, along)
        .addScaledVector(pole, off)
      const [one, two] = [bones[FIRST + 2 * i], bones[FIRST + 2 * i + 1]]
      one.position.copy(shoulder)
      one.quaternion.setFromUnitVectors(
        AT_REST,
        way.copy(elbow).sub(shoulder).normalize(),
      )
      two.position.copy(elbow)
      two.quaternion.setFromUnitVectors(
        AT_REST,
        way.copy(hand).sub(elbow).normalize(),
      )
    })
  }
  return { root, mesh, material, hold, fade, dispose }
}

type Own = ReturnType<typeof createOne> & {
  id: string | null
  x: number
  z: number
  strides: number
  turned: number
  pace: number
}

/** More than are ever about at once: see NIGHT.hunters of the town. */
const MOST = 12

/** How long they gather themselves, run and lie there, in steps. */
export type ClayPace = Readonly<{
  warns: number
  run: Readonly<{ steps: number }>
  rests: number
}>

/** All of clay, who are there from the start and lent to whoever comes into sight. */
export const createClay = (makeMaterial: () => Material) => {
  const group = new Group()
  const shape = clayShape()
  const all = Array.from({ length: MOST }, (): Own => {
    const one = createOne(shape, makeMaterial())
    group.add(one.root)
    return { ...one, id: null, x: 0, z: 0, strides: 0, turned: 0, pace: 0 }
  })
  const of = (id: string) => all.find((each) => each.id === id)
  const hide = (id: string) => {
    const one = of(id)
    if (!one) return
    one.id = null
    one.root.visible = false
  }
  return {
    group,
    hide,
    /** Those who aren't there any more are free again. */
    keep(ids: Readonly<Record<string, unknown>>) {
      for (const one of all) {
        if (one.id !== null && !(one.id in ids)) one.id = null
        if (one.id === null) one.root.visible = false
      }
    },
    show(
      id: string,
      { does, since, mind }: Foe,
      { x, z }: Readonly<{ x: number; z: number }>,
      /** Which way it looks, in radians: 0 is south. */
      turned: number,
      now: number,
      passed: number,
      shown: number,
      { warns, run, rests }: ClayPace = RAID.hunters.clay,
    ) {
      let one = of(id)
      if (!one) {
        one = all.find((each) => each.id === null)
        if (!one) return
        Object.assign(one, { id, x, z, turned, pace: 0, strides: (x + z) % 1 })
      }
      one.root.visible = true
      one.fade(shown)
      one.mesh.castShadow = shown > 0.5
      const far = Math.hypot(x - one.x, z - one.z)
      const pace = passed > 0 && far < 2 ? far / passed : 0
      one.pace += (pace - one.pace) * (1 - Math.exp(-14 * passed))
      one.strides += far < 2 ? far / strideOfClay(one.pace) : 0
      one.x = x
      one.z = z
      const off = Math.atan2(
        Math.sin(turned - one.turned),
        Math.cos(turned - one.turned),
      )
      one.turned += off * (1 - Math.exp(-16 * passed))
      const took = now - since
      const who = id.length + (id.codePointAt(id.length - 1) ?? 0)
      one.hold(
        does === "warns"
          ? gathers(took / warns, now)
          : does === "runs"
            ? lunges(took / run.steps)
            : does === "rests"
              ? sprawls(took / rests, now)
              : one.pace > 0.3
                ? goes(one.strides, one.pace)
                : mind
                  ? looks(now, who)
                  : still(),
      )
      one.root.position.set(x, 0, z)
      one.root.rotation.y = one.turned
    },
    showEverything() {
      for (const { root } of all) root.visible = true
    },
    dispose() {
      for (const each of all) each.dispose()
      shape.dispose()
    },
  }
}
