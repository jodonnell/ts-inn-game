import {
  Bone,
  BufferAttribute,
  BufferGeometry,
  Color,
  CubicBezierCurve3,
  Matrix4,
  MeshDepthMaterial,
  Quaternion,
  Skeleton,
  SkinnedMesh,
  Sphere,
  Vector3,
  type Material,
} from "three"
import { lump } from "./bodies"
import type { GooseStance } from "./gooseMoves"
import { smooth } from "./poses"
import { replaceIn } from "./shaders"
import { cover, join, mixed, paint, rod, type Corner3 } from "./shapes"
import { SIDES, signOf, type Side } from "./stance"

/*
 * A white farm goose, as tall as a person's waist, and its joints. Like people it
 * is a single mesh, which is drawn at once. How it holds itself is in
 * `gooseMoves.ts`.
 */

const WHITE = 0xf3efe6
const SHADED = 0xcfc9bd
const FEATHERS = 0x9a948a
const ORANGE = 0xf07c12
const PALE_ORANGE = 0xf6a24a
const EYE_WHITE = 0xfff6e4
const BLACK = 0x17120f
const MOUTH = 0x9c2f2c
const TONGUE = 0xe5807a

/** Where things are on a goose that isn't moved: on its left, if there are two. */
const HIPS = 0.2
const NECK = { y: 0.285, z: 0.105, long: 0.26 }
const HEAD_AT = NECK.y + NECK.long
const JAW = { y: -0.012, z: 0.03 }
const EYE = { x: 0.036, y: 0.02, z: 0.034, turn: 0.95 }
const TAIL = { y: 0.27, z: -0.18 }
const WING = { x: 0.1, y: 0.25, z: 0.07, long: 0.33, bends: 0.5 }
const LEG = { x: 0.068, top: 0.17, ankle: 0.016 }

/** Its neck bends as a curve does, through this many joints. */
const NECKS = ["neck0", "neck1", "neck2", "neck3", "neck4"] as const
const JOINTS = [
  ...(["body", "tail", "head", "jaw", "eyes"] as const),
  ...NECKS,
  ...(["leftWing", "leftTip", "leftLeg", "leftFoot"] as const),
  ...(["rightWing", "rightTip", "rightLeg", "rightFoot"] as const),
] as const
type Joint = (typeof JOINTS)[number]

/** Has a shape go along with a joint, or each corner with a share of a second. */
const goWith = (
  shape: BufferGeometry,
  joint: Joint,
  next?: (x: number, y: number, z: number) => readonly [Joint, Joint, number],
) => {
  const places = shape.getAttribute("position")
  const joints = new Uint8Array(places.count * 4)
  const weights = new Float32Array(places.count * 4)
  for (let i = 0; i < places.count; i += 1) {
    const [one, other, share] = next?.(
      places.getX(i),
      places.getY(i),
      places.getZ(i),
    ) ?? [joint, joint, 0]
    joints.set([JOINTS.indexOf(one), JOINTS.indexOf(other)], i * 4)
    weights.set([1 - share, share], i * 4)
  }
  return shape
    .setAttribute("skinIndex", new BufferAttribute(joints, 4))
    .setAttribute("skinWeight", new BufferAttribute(weights, 4))
}

/** Gives each corner a colour by where it is. */
const tint = (
  shape: BufferGeometry,
  colorAt: (x: number, y: number, z: number) => number,
) => {
  const places = shape.getAttribute("position")
  const colors = shape.getAttribute("color")
  const color = new Color()
  for (let i = 0; i < places.count; i += 1) {
    color.set(colorAt(places.getX(i), places.getY(i), places.getZ(i)))
    colors.setXYZ(i, color.r, color.g, color.b)
  }
  return shape
}

/** Goes smoothly through these rows of numbers, for `v` from 0 to 1. */
const through =
  (rows: readonly (readonly number[])[]) =>
  (v: number): number[] => {
    const at = Math.min(1, Math.max(0, v)) * (rows.length - 1)
    const i = Math.min(rows.length - 2, Math.floor(at))
    const t = at - i
    const row = (by: number) =>
      rows[Math.min(rows.length - 1, Math.max(0, i + by))]
    return rows[0].map((_, column) => {
      const [a, b, c, d] = [-1, 0, 1, 2].map((by) => row(by)[column])
      return (
        b +
        (t *
          (c -
            a +
            t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))) /
          2
      )
    })
  }

/**
 * Something round and closed: `at` says where its skin is, so far round it and
 * so far along it, from one end to the other. Smooth all over, whichever way
 * round it goes.
 */
const closed = (
  sides: number,
  rows: number,
  at: (round: number, v: number) => Corner3,
  color: number,
) => {
  const places: number[] = []
  const normals: number[] = []
  const corners: number[] = []
  const [here, a, b] = [new Vector3(), new Vector3(), new Vector3()]
  const between = (to: Vector3, one: Corner3, other: Corner3) =>
    to.set(...other).sub(here.set(...one))
  const little = 0.002
  for (let row = 0; row <= rows; row += 1) {
    for (let side = 0; side <= sides; side += 1) {
      const round = (2 * Math.PI * side) / sides
      const v = row / rows
      places.push(...at(round, v))
      // Its ends are points, where nothing goes round.
      const inside = Math.min(1 - little, Math.max(little, v))
      between(a, at(round - 0.01, inside), at(round + 0.01, inside))
      between(b, at(round, inside - little), at(round, inside + little))
      normals.push(...a.cross(b).normalize().toArray())
      if (row === rows || side === sides) continue
      const first = row * (sides + 1) + side
      const above = first + sides + 1
      corners.push(first, first + 1, above, first + 1, above + 1, above)
    }
  }
  const spot = (corner: number, to: Vector3) => to.fromArray(places, corner * 3)
  let volume = 0
  for (let i = 0; i < corners.length; i += 3) {
    spot(corners[i + 1], a).cross(spot(corners[i + 2], b))
    volume += spot(corners[i], here).dot(a)
  }
  if (volume < 0) {
    corners.reverse()
    normals.forEach((value, i) => (normals[i] = -value))
  }
  const array = (values: number[], size: number) =>
    new BufferAttribute(new Float32Array(values), size)
  return paint(
    new BufferGeometry()
      .setIndex(corners)
      .setAttribute("position", array(places, 3))
      .setAttribute("normal", array(normals, 3))
      .setAttribute("uv", array(new Array((places.length / 3) * 2).fill(0), 2)),
    color,
  )
}

/** Something round that lies along z: z, height, half its width, half its height. */
const lying = (
  rows: readonly (readonly [number, number, number, number])[],
  [sides, steps]: readonly [number, number],
  color: number,
) => {
  const along = through(rows)
  return closed(
    sides,
    steps,
    (round, v) => {
      const [z, y, wide, tall] = along(v)
      return [Math.cos(round) * wide, y + Math.sin(round) * tall, z]
    },
    color,
  )
}

const body = () =>
  goWith(
    tint(
      lying(
        [
          [-0.29, 0.332, 0, 0],
          [-0.284, 0.328, 0.034, 0.008],
          [-0.24, 0.302, 0.054, 0.023],
          [-0.18, 0.267, 0.082, 0.062],
          [-0.09, 0.238, 0.115, 0.104],
          [0.02, 0.228, 0.126, 0.118],
          [0.1, 0.238, 0.114, 0.112],
          [0.155, 0.25, 0.083, 0.086],
          [0.18, 0.256, 0.045, 0.048],
          [0.188, 0.258, 0, 0],
        ],
        [16, 17],
        WHITE,
      ),
      (_, y) => mixed(SHADED, WHITE, smooth((y - 0.1) / 0.14)),
    ),
    "body",
    (_, __, z) => ["body", "tail", smooth((-0.15 - z) / 0.08)],
  )

const neck = () => {
  const [low, high] = [NECK.y - 0.03, HEAD_AT + 0.02]
  const widthAt = through([[0.082], [0.07], [0.054], [0.045], [0.041], [0.04]])
  const parts = NECKS.length - 1
  return goWith(
    closed(
      12,
      15,
      (round, v) => {
        const [wide] = widthAt(v)
        return [
          Math.sin(round) * wide,
          low + (high - low) * v,
          NECK.z + Math.cos(round) * wide,
        ]
      },
      WHITE,
    ),
    "neck0",
    (_, y) => {
      const at = Math.min(
        parts,
        Math.max(0, ((y - NECK.y) / NECK.long) * parts),
      )
      const part = Math.min(parts - 1, Math.floor(at))
      return [NECKS[part], NECKS[part + 1], smooth(at - part)]
    },
  )
}

/** Heads are larger than life, as those of people are. */
const HEAD_SIZE = 1.25
const bigger = (shape: BufferGeometry) =>
  shape.scale(HEAD_SIZE, HEAD_SIZE, HEAD_SIZE).translate(0, HEAD_AT, NECK.z)

const head = () => {
  const own = [
    lump([0, 0.004, 0.012], [0.053, 0.052, 0.068], WHITE, {
      ...{ sides: 16, rings: 12 },
    }),
    // Its forehead goes down into the beak
    lump([0, 0.012, 0.05], [0.036, 0.034, 0.034], WHITE, {
      ...{ sides: 12, rings: 8 },
    }),
    cover(
      lying(
        [
          [0.05, 0.004, 0, 0],
          [0.052, 0.004, 0.035, 0.034],
          [0.085, -0.002, 0.03, 0.026],
          [0.12, -0.007, 0.028, 0.014],
          [0.15, -0.01, 0.026, 0.01],
          [0.168, -0.013, 0.017, 0.008],
          [0.172, -0.014, 0, 0],
        ],
        [12, 12],
        ORANGE,
      ),
      "plain",
      0.5,
    ),
    lump([0, -0.013, 0.164], [0.011, 0.005, 0.009], PALE_ORANGE),
  ].map((shape) => goWith(bigger(shape), "head"))
  const jaw = [
    cover(
      lying(
        [
          [0.04, -0.014, 0, 0],
          [0.045, -0.015, 0.028, 0.014],
          [0.09, -0.016, 0.026, 0.01],
          [0.13, -0.017, 0.024, 0.007],
          [0.155, -0.018, 0.014, 0.005],
          [0.16, -0.018, 0, 0],
        ],
        [10, 8],
        ORANGE,
      ),
      "plain",
      0.5,
    ),
    lump([0, -0.0095, 0.09], [0.019, 0.006, 0.05], MOUTH),
    lump([0, -0.005, 0.095], [0.011, 0.006, 0.045], TONGUE),
  ].map((shape) => goWith(bigger(shape), "jaw"))
  // Big and round, a little to the front, with a frown over them
  const face = SIDES.flatMap((side) => {
    const sign = signOf(side)
    const outwards = (shape: BufferGeometry) =>
      shape.rotateY(sign * EYE.turn).translate(sign * EYE.x, EYE.y, EYE.z)
    const round = { sides: 14, rings: 10 }
    const eye = [
      lump([0, 0, 0], [0.028, 0.03, 0.012], ORANGE, round),
      cover(
        lump([0, 0, 0.004], [0.0235, 0.0255, 0.014], EYE_WHITE, round),
        ...(["plain", 0.6] as const),
      ),
      lump([-sign * 0.006, 0.001, 0.0155], [0.0135, 0.0155, 0.0045], BLACK),
    ].map((shape) => goWith(bigger(outwards(shape)), "eyes"))
    const brow = rod(
      [
        [-sign * 0.027, 0.012, 0.014],
        [0, 0.024, 0.0145],
        [sign * 0.022, 0.031, 0.003],
      ],
      ...([0.0068, BLACK, 4] as const),
    )
    return [...eye, goWith(bigger(outwards(brow)), "head")]
  })
  return [...own, ...jaw, ...face]
}

/** Spread straight out, with feathers behind and at its tip. */
const wing = (side: Side) => {
  const sign = signOf(side)
  const { x, y, z, long, bends } = WING
  // Where its middle is, from front to back, half its breadth and its thickness
  const along = through([
    [-0.02, 0, 0],
    [-0.022, 0.07, 0.016],
    [-0.03, 0.088, 0.017],
    [-0.038, 0.092, 0.014],
    [-0.055, 0.086, 0.011],
    [-0.083, 0.07, 0.008],
    [-0.12, 0.045, 0.006],
    [-0.15, 0, 0],
  ])
  const shape = closed(
    10,
    20,
    (round, v) => {
      const [middle, broad, thick] = along(v)
      const front = Math.cos(round)
      // Feathers stick out behind, one beside the other.
      const feather = Math.max(0, -front) * Math.abs(Math.sin(5 * Math.PI * v))
      return [
        sign * (x + long * v),
        y + Math.sin(round) * thick + 0.036 * (1 - front * front),
        z + middle + broad * front * (1 + 0.2 * feather),
      ]
    },
    WHITE,
  )
  tint(shape, (px, _, pz) => {
    const v = (sign * px - x) / long
    const [middle, broad] = along(v)
    const back = (z + middle - pz) / Math.max(0.01, broad)
    // Dark between one feather and the next
    const gap = 1 - 0.75 * Math.abs(Math.sin(5 * Math.PI * v))
    return mixed(WHITE, FEATHERS, gap * smooth((back - 0.1) / 0.6))
  })
  return goWith(shape, `${side}Wing`, (px) => {
    const v = (sign * px - x) / long
    return [`${side}Wing`, `${side}Tip`, smooth((v - bends) / 0.25 + 0.5)]
  })
}

const leg = (side: Side) => {
  const sign = signOf(side)
  const { x, top, ankle } = LEG
  const foot = lying(
    [
      [-0.032, 0.008, 0, 0],
      [-0.028, 0.008, 0.01, 0.008],
      [0.01, 0.01, 0.02, 0.01],
      [0.06, 0.007, 0.044, 0.007],
      [0.088, 0.006, 0.05, 0.006],
      [0.1, 0.005, 0.034, 0.005],
      [0.104, 0.005, 0, 0],
    ],
    [10, 10],
    ORANGE,
  )
    // Its toes point in, as it is a goose.
    .rotateY(-sign * 0.12)
    .translate(sign * x, 0, 0)
  return [
    goWith(foot, `${side}Foot`),
    goWith(
      rod(
        [
          [sign * x, ankle - 0.008, 0],
          [sign * x, top + 0.02, 0],
        ],
        ...([0.0145, ORANGE, 1] as const),
      ),
      `${side}Leg`,
    ),
    // Feathers, down to its knee
    goWith(
      lump([sign * (x + 0.004), 0.145, 0], [0.043, 0.05, 0.055], SHADED, {
        ...{ sides: 12, rings: 8 },
      }),
      "body",
    ),
  ]
}

/** For every goose there is. It has to be disposed of by who made it. */
export const makeGooseShape = () =>
  join([
    body(),
    neck(),
    ...head(),
    ...SIDES.flatMap((side) => [wing(side), ...leg(side)]),
  ])

/** Its joints, before anything is moved. */
const makeJoints = () => {
  const at = (x: number, y: number, z: number, parent?: Bone) => {
    const bone = new Bone()
    bone.position.set(x, y, z)
    bone.rotation.order = "YXZ"
    parent?.add(bone)
    return bone
  }
  const body = at(0, HIPS, 0)
  const tail = at(0, TAIL.y - HIPS, TAIL.z, body)
  const head = at(0, HEAD_AT, NECK.z)
  const jaw = at(0, JAW.y * HEAD_SIZE, JAW.z * HEAD_SIZE, head)
  const eyes = at(0, EYE.y * HEAD_SIZE, EYE.z * HEAD_SIZE, head)
  const necks = NECKS.map((_, i) =>
    at(0, NECK.y + (NECK.long * i) / (NECKS.length - 1), NECK.z),
  )
  const ofSide = (side: Side) => {
    const sign = signOf(side)
    const { x, y, z, long, bends } = WING
    const wing = at(sign * x, y - HIPS, z, body)
    return {
      wing,
      tip: at(sign * long * bends, 0, 0, wing),
      leg: at(sign * LEG.x, LEG.top, 0),
      foot: at(sign * LEG.x, LEG.ankle, 0),
    }
  }
  const sides = { left: ofSide("left"), right: ofSide("right") }
  const { left, right } = sides
  return {
    ...{ body, tail, head, jaw, eyes, necks, sides },
    all: [
      ...[body, tail, head, jaw, eyes, ...necks],
      ...[left.wing, left.tip, left.leg, left.foot],
      ...[right.wing, right.tip, right.leg, right.foot],
    ],
    /** Those that hang from nothing but the goose. */
    roots: [
      ...[body, head, ...necks],
      ...[left.leg, left.foot, right.leg, right.foot],
    ],
  }
}

/**
 * Has a material bend its shape with these joints, as numbers and not in a
 * texture, which is slow to send: see `bendWith` in `figures.ts`.
 */
const bendWith = <T extends Material>(material: T, joints: Float32Array): T => {
  const own = material.onBeforeCompile.bind(material)
  const ownKey = material.customProgramCacheKey()
  material.onBeforeCompile = (shader, renderer) => {
    own(shader, renderer)
    shader.uniforms.uJoints = { value: joints }
    shader.vertexShader = replaceIn(
      shader.vertexShader,
      "#include <skinning_pars_vertex>",
      `uniform mat4 bindMatrix;
      uniform mat4 bindMatrixInverse;
      uniform mat4 uJoints[ ${JOINTS.length} ];
      mat4 getBoneMatrix( const in float i ) { return uJoints[ int( i ) ]; }`,
    )
  }
  material.customProgramCacheKey = () => `goose joints ${ownKey}`
  return material
}

const AXES = {
  x: new Vector3(1, 0, 0),
  y: new Vector3(0, 1, 0),
  z: new Vector3(0, 0, 1),
}
/**
 * A left wing that is folded: it goes back along its side, with its upper side
 * out and its feathers up, leaning over its back and towards its tail.
 */
const FOLDED = new Quaternion()
  .setFromAxisAngle(AXES.y, 0.13)
  .multiply(new Quaternion().setFromAxisAngle(AXES.x, 0.06))
  .multiply(new Quaternion().setFromAxisAngle(AXES.z, 0.5))
  .multiply(
    new Quaternion().setFromRotationMatrix(
      new Matrix4().makeBasis(
        new Vector3(0, 0, -1),
        new Vector3(1, 0, 0),
        new Vector3(0, -1, 0),
      ),
    ),
  )
/** How far out and down a wing starts while it is folded, clear of its body. */
const BESIDE = { out: 0.022, down: 0.02 }
/** A wing is longer when it is spread. */
const LONGER = { folded: 0.92, spread: 1.45 }
/** How far down the lower half of its beak goes. */
const GAPE = 0.62

export type Goose = Readonly<{
  mesh: SkinnedMesh
  /** Puts its joints this way. */
  hold: (stance: GooseStance) => void
  /** Frees the goose and its material, but not its shape. */
  dispose: () => void
}>

export const createGoose = (
  shape: BufferGeometry,
  /** For no other goose, as it bends with its joints from now on. */
  material: Material,
): Goose => {
  const mesh = new SkinnedMesh(shape, material)
  const { body, tail, head, jaw, eyes, necks, sides, all, roots } = makeJoints()
  mesh.add(...roots)
  mesh.updateMatrixWorld(true)
  const skeleton = new Skeleton(all)
  mesh.bind(skeleton)
  // three.js would do so later, and put the joints in another list then.
  skeleton.computeBoneTexture()
  const joints = skeleton.boneMatrices!.subarray(0, 16 * JOINTS.length)
  bendWith(material, joints)
  const shadow = bendWith(new MeshDepthMaterial(), joints)
  mesh.customDepthMaterial = shadow
  // Wherever its beak and its wings may reach
  mesh.boundingSphere = new Sphere(new Vector3(0, 0.35, 0), 0.8)

  const curve = new CubicBezierCurve3()
  const [towards, turn] = [new Vector3(), new Quaternion()]

  /** From its breast to its head, however far that is. */
  const holdNeck = ({ neckOut, neckIn }: GooseStance) => {
    const { v0, v1, v2, v3 } = curve
    v0.set(0, NECK.y - HIPS, NECK.z).applyMatrix4(body.matrix)
    v3.copy(head.position)
    const far = 0.42 * v0.distanceTo(v3)
    // Both ends lean to where the head is.
    const [aside, ahead] = [v3.x - v0.x, Math.max(0.1, v3.z - v0.z)]
    const across = Math.hypot(aside, ahead)
    const leaning = (angle: number, to: Vector3) =>
      to.set(
        (Math.sin(angle) * aside) / across,
        Math.cos(angle),
        (Math.sin(angle) * ahead) / across,
      )
    v1.copy(leaning(neckOut, towards)).multiplyScalar(far).add(v0)
    v2.copy(leaning(neckIn, towards)).multiplyScalar(-far).add(v3)
    const parts = necks.length - 1
    necks.forEach((bone, i) => {
      curve.getPoint(i / parts, bone.position)
      curve.getTangent(i / parts, towards)
      bone.quaternion.setFromUnitVectors(AXES.y, towards)
    })
    // Longer or shorter, but as thick as ever
    necks.forEach((bone, i) => {
      const [from, to] = [
        necks[Math.max(0, i - 1)],
        necks[Math.min(parts, i + 1)],
      ]
      const usual = (NECK.long * (i === 0 || i === parts ? 1 : 2)) / parts
      bone.scale.y = from.position.distanceTo(to.position) / usual
    })
  }

  const holdWing = (side: Side, { open, lift, tip, cup }: GooseStance) => {
    const { wing, tip: outer } = sides[side]
    const sign = signOf(side)
    const { quaternion } = wing
    const folded = 1 - open
    wing.position.x = sign * (WING.x + BESIDE.out * folded)
    wing.position.y = WING.y - HIPS - BESIDE.down * folded
    // Both as if it were the left one
    turn
      .setFromAxisAngle(AXES.z, lift)
      .multiply(new Quaternion().setFromAxisAngle(AXES.x, -cup))
    quaternion.copy(FOLDED).slerp(turn, open)
    if (sign < 0) {
      quaternion.set(quaternion.x, -quaternion.y, -quaternion.z, quaternion.w)
    }
    wing.scale.x = LONGER.folded + (LONGER.spread - LONGER.folded) * open
    outer.rotation.z = sign * (tip * open - 0.4 * folded)
  }

  const holdLeg = (
    side: Side,
    { ahead, up, toes }: GooseStance["legs"][Side],
  ) => {
    const { leg, foot } = sides[side]
    foot.position.set(signOf(side) * LEG.x, LEG.ankle + up, ahead)
    foot.rotation.x = toes
    leg.position
      .set(signOf(side) * LEG.x, LEG.top - HIPS, 0)
      .applyMatrix4(body.matrix)
    towards.copy(leg.position).sub(foot.position)
    leg.scale.y = towards.length() / (LEG.top - LEG.ankle)
    leg.quaternion.setFromUnitVectors(AXES.y, towards.normalize())
  }

  return {
    mesh,
    hold(stance) {
      const { rise, pitch, yaw, roll, bodyAside } = stance
      body.position.set(bodyAside, HIPS + rise, 0)
      body.rotation.set(-pitch, yaw, roll)
      body.updateMatrix()
      head.position.set(stance.headAside, stance.headUp, stance.headAhead)
      head.rotation.set(stance.nod, stance.turn, stance.tilt)
      jaw.rotation.x = GAPE * stance.gape
      eyes.scale.y = Math.max(0.08, stance.eyes)
      tail.rotation.set(stance.tailUp, stance.tailAside, 0)
      holdNeck(stance)
      for (const side of SIDES) {
        holdWing(side, stance)
        holdLeg(side, stance.legs[side])
      }
    },
    dispose() {
      for (const each of [skeleton, material, shadow]) each.dispose()
    },
  }
}
