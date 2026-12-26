import {
  Sphere,
  Vector3,
  type BufferGeometry,
  type Material,
  type SkinnedMesh,
} from "three"
import { closed, goingWith, jointAt, lying, through, tint } from "./animals"
import { bendable } from "@/src/shared/render/bendable"
import { lump } from "@/src/shared/render/bodies"
import { STAGE_RED } from "@/src/shared/render/clothes"
import { smooth } from "@/src/shared/render/easing"
import { PAWS, TAIL_PARTS, type MouseStance, type Paw } from "./mouseMoves"
import {
  block,
  cover,
  join,
  mixed,
  rod,
  type Corner3,
} from "@/src/shared/render/shapes"
import { SIDES, signOf } from "@/src/shared/render/stance"

/*
 * A mouse, much larger than life so that it is seen at once, and its joints. Like
 * people it is a single mesh, which is drawn at once. How it holds itself is in
 * `mouseMoves.ts`.
 */

const FUR = 0xbac6e2
const BELLY = 0xe8e6ee
const PINK = 0xf598a6
const NOSE = 0xe8506e
const WHITE = 0xfffaf0
const BLACK = 0x17120f

/** Where things are on a mouse that isn't moved: on its left, if there are two. */
const HIPS = { y: 0.1, z: -0.1 }
export const HEAD = { y: 0.2, z: 0.15 }
/** Heads are larger than life, as those of people are. */
export const HEAD_SIZE = 1.1
/** In its head, from the middle of that and before it gets larger. */
export const EAR = { x: 0.076, y: 0.062, z: -0.035, size: 0.096 }
export const EYES = { x: 0.043, y: 0.05, z: 0.052 }
export const NOSE_AT = { y: -0.032, z: 0.165 }
export const TAIL = { y: 0.1, z: -0.18, long: 0.52, low: 0.02 }
const PAW_AT: Readonly<Record<"Fore" | "Hind", { x: number; z: number }>> = {
  Fore: { x: 0.055, z: 0.06 },
  Hind: { x: 0.082, z: -0.1 },
}
/** Where legs start in its body, and end in its paws. */
export const LEG = { top: 0.1, ankle: 0.022 }

export const TAILS = [
  "tail0",
  "tail1",
  "tail2",
  "tail3",
  "tail4",
  "tail5",
  "tail6",
] as const
export const legOf = (paw: Paw) => `${paw}Leg` as const
const JOINTS = [
  ...(["body", "head", "leftEar", "rightEar", "eyes", "nose"] as const),
  ...TAILS,
  ...PAWS,
  ...PAWS.map(legOf),
]
type Joint = (typeof JOINTS)[number]
export const goWith = goingWith<Joint>(JOINTS)

export const placeOf = (paw: Paw) => {
  const { x, z } = PAW_AT[paw.endsWith("Fore") ? "Fore" : "Hind"]
  return { x: signOf(paw.startsWith("left") ? "left" : "right") * x, z }
}

const body = () =>
  goWith(
    tint(
      lying(
        [
          [-0.205, 0.105, 0, 0],
          [-0.195, 0.106, 0.052, 0.05],
          [-0.145, 0.122, 0.106, 0.098],
          [-0.065, 0.13, 0.12, 0.112],
          [0.03, 0.13, 0.1, 0.095],
          [0.1, 0.135, 0.07, 0.07],
          [0.125, 0.14, 0, 0],
        ],
        [12, 9],
        FUR,
      ),
      (_, y) => mixed(BELLY, FUR, smooth((y - 0.045) / 0.05)),
    ),
    "body",
  )

const head = () => {
  const inHead = (shape: BufferGeometry) =>
    shape.scale(HEAD_SIZE, HEAD_SIZE, HEAD_SIZE).translate(0, HEAD.y, HEAD.z)
  const round = { sides: 10, rings: 7 }
  const skull = tint(
    lying(
      [
        [-0.105, 0.005, 0, 0],
        [-0.095, 0.005, 0.05, 0.048],
        [-0.045, 0.01, 0.098, 0.088],
        [0.015, 0.006, 0.1, 0.088],
        [0.07, -0.012, 0.07, 0.06],
        [0.12, -0.026, 0.038, 0.033],
        [0.155, -0.032, 0.016, 0.015],
        [0.162, -0.032, 0, 0],
      ],
      [14, 10],
      FUR,
    ),
    (_, y) => mixed(BELLY, FUR, smooth((y + 0.055) / 0.04)),
  )
  const teeth = [-1, 1].map((sign) =>
    block(
      { x: sign * 0.0085 - 0.0075, z: 0.118, width: 0.015, depth: 0.01 },
      -0.082,
      0.034,
      WHITE,
      0,
    ),
  )
  const ears = SIDES.flatMap((side) => {
    const { x, y, z, size } = EAR
    return [
      lump([0, size * 0.75, 0], [size, size, 0.026], FUR, {
        ...{ sides: 6, rings: 8 },
      }),
      lump([0, size * 0.75, 0.0175], [size * 0.72, size * 0.72, 0.012], PINK, {
        ...{ sides: 6, rings: 7 },
      }),
    ].map((shape) =>
      goWith(
        inHead(
          shape
            // Out to its side, and a little open to it
            .rotateY(signOf(side) * 0.5)
            .rotateZ(signOf(side) * -0.55)
            .translate(signOf(side) * x, y, z),
        ),
        `${side}Ear`,
      ),
    )
  })
  const eyes = SIDES.flatMap((side) => {
    const sign = signOf(side)
    // To the front, and up to who is taller
    const outwards = (shape: BufferGeometry) =>
      inHead(
        shape
          .rotateX(-0.3)
          .rotateY(sign * 0.38)
          .translate(sign * EYES.x, EYES.y, EYES.z),
      )
    const eye = [
      cover(lump([0, 0, 0], [0.043, 0.05, 0.032], WHITE, round), "plain", 0.6),
      lump([-sign * 0.007, 0.002, 0.0285], [0.0165, 0.02, 0.0065], BLACK, {
        ...{ sides: 8, rings: 5 },
      }),
    ].map((shape) => goWith(outwards(shape), "eyes"))
    // Up in the middle, as it is worried
    const brow = rod(
      [
        [-sign * 0.026, 0.072, 0.018],
        [sign * 0.004, 0.068, 0.02],
        [sign * 0.028, 0.055, 0.012],
      ],
      ...([0.0062, BLACK, 3] as const),
    )
    return [...eye, goWith(outwards(brow), "head")]
  })
  const nose = [
    cover(
      lump([0, NOSE_AT.y, NOSE_AT.z], [0.021, 0.019, 0.017], NOSE, {
        ...{ sides: 8, rings: 5 },
      }),
      "plain",
      0.7,
    ),
    ...SIDES.flatMap((side) =>
      [0.014, -0.014].map((up) => {
        const sign = signOf(side)
        return rod(
          [
            [sign * 0.018, -0.032 + up * 0.4, 0.132],
            [sign * 0.115, -0.028 + up * 2, 0.115],
          ],
          ...([0.0032, BLACK, 1] as const),
        )
      }),
    ),
  ].map((shape) => goWith(inHead(shape), "nose"))
  return [
    ...[skull, ...teeth].map((shape) => goWith(inHead(shape), "head")),
    ...[...ears, ...eyes, ...nose],
  ]
}

/** Straight out behind it. */
const tail = () => {
  const { y, z, long } = TAIL
  const widthAt = through([[0.024], [0.019], [0.016], [0.013], [0.01], [0]])
  return goWith(
    closed(
      6,
      14,
      (round, v) => {
        const [wide] = widthAt(v)
        return [
          Math.cos(round) * wide,
          y + Math.sin(round) * wide,
          z + 0.02 - (long + 0.02) * v,
        ]
      },
      PINK,
    ),
    "tail0",
    (_, __, back) => {
      const at = Math.max(0, ((z - back) / long) * TAIL_PARTS)
      const part = Math.min(TAIL_PARTS - 1, Math.floor(at))
      return [TAILS[part], TAILS[part + 1], smooth(at - part)]
    },
  )
}

const leg = (paw: Paw) => {
  const { x, z } = placeOf(paw)
  const isHind = paw.endsWith("Hind")
  const [wide, long] = isHind ? [0.032, 0.062] : [0.027, 0.036]
  const foot = lump([x, 0.0185, z + long * 0.5], [wide, 0.0185, long], PINK, {
    ...{ sides: 8, rings: 5 },
  })
  return [
    goWith(foot, paw),
    goWith(
      rod(
        [
          [x, LEG.ankle, z],
          [x, LEG.top, z],
        ],
        ...([0.02, FUR, 1] as const),
      ),
      legOf(paw),
    ),
  ]
}

const shapeParts = () => [body(), ...head(), tail(), ...PAWS.flatMap(leg)]

/** For every mouse there is. It has to be disposed of by who made it. */
export const makeMouseShape = () => join(shapeParts())

/** The bow tie of a mouse that belongs to somebody, under its chin and over its back. */
const tie = () => {
  const { y, z } = { y: 0.135, z: 0.125 }
  const bow = (x: number, size: Corner3, tilt = 0) => [
    // Seen from in front as it sits up, and from above as it runs
    lump([x, y + 0.002, z + 0.075], size, STAGE_RED, { tilt }),
    lump([x, y + 0.115, z - 0.075], size, STAGE_RED, { tilt }),
  ]
  return [
    ...SIDES.flatMap((side) =>
      bow(signOf(side) * 0.042, [0.036, 0.027, 0.018], signOf(side) * 0.25),
    ),
    ...bow(0, [0.015, 0.018, 0.019]),
  ].map((shape) => goWith(shape, "body"))
}

/** The same for Trevor, who looks like any other but for that: see trevor.ts in src/sim. */
export const makeTrevorShape = () => join([...shapeParts(), ...tie()])

/** Its joints, before anything is moved. */
const makeJoints = () => {
  const body = jointAt(0, HIPS.y, HIPS.z)
  const head = jointAt(0, HEAD.y, HEAD.z)
  const inHead = (x: number, y: number, z: number) =>
    jointAt(x * HEAD_SIZE, y * HEAD_SIZE, z * HEAD_SIZE, head)
  const ears = {
    left: inHead(EAR.x, EAR.y, EAR.z),
    right: inHead(-EAR.x, EAR.y, EAR.z),
  }
  const eyes = inHead(0, EYES.y, EYES.z)
  // Between its whiskers, for them to go along
  const nose = inHead(0, NOSE_AT.y, NOSE_AT.z - 0.04)
  const tails = TAILS.map((_, i) =>
    jointAt(0, TAIL.y, TAIL.z - (TAIL.long * i) / TAIL_PARTS),
  )
  const paws = PAWS.map((paw) => {
    const { x, z } = placeOf(paw)
    return { paw, foot: jointAt(x, 0, z), leg: jointAt(x, LEG.top, z) }
  })
  const [feet, legs] = [
    paws.map(({ foot }) => foot),
    paws.map(({ leg }) => leg),
  ]
  return {
    ...{ body, head, ears, eyes, nose, tails, paws },
    all: [
      ...[body, head, ears.left, ears.right, eyes, nose],
      ...[...tails, ...feet, ...legs],
    ],
    /** Those that hang from nothing but the mouse. */
    roots: [body, head, ...tails, ...feet, ...legs],
  }
}

/** How far back its ears go, and how narrow they get. */
const FLAT = { back: 1.05, narrow: 0.62 }
const [UP, BACK] = [new Vector3(0, 1, 0), new Vector3(0, 0, -1)]

export type Mouse = Readonly<{
  mesh: SkinnedMesh
  /** Puts its joints this way. */
  hold: (stance: MouseStance) => void
  /** Frees the mouse and its material, but not its shape. */
  dispose: () => void
}>

export const createMouse = (
  shape: BufferGeometry,
  /** For no other mouse, as it bends with its joints from now on. */
  material: Material,
): Mouse => {
  const joints = makeJoints()
  const { body, head, ears, eyes, nose, tails, paws } = joints
  // Wherever its tail may reach
  const reach = new Sphere(new Vector3(0, 0.2, 0), 0.95)
  const { mesh, dispose } = bendable(shape, material, joints, reach)
  const towards = new Vector3()

  /** From where it starts in its body down to the floor, and up at its tip. */
  const holdTail = ({ tail, tailUp }: MouseStance) => {
    const [first] = tails
    first.position
      .set(0, TAIL.y - HIPS.y, TAIL.z - HIPS.z)
      .applyMatrix4(body.matrix)
    const top = Math.max(TAIL.low, first.position.y)
    first.position.y = top
    const long = TAIL.long / TAIL_PARTS
    tail.forEach((aside, i) => {
      const [from, to] = [tails[i], tails[i + 1]]
      const far = (i + 1) / TAIL_PARTS
      const height =
        top + (TAIL.low - top) * smooth(far * 2) + 0.2 * tailUp * far * far
      const down = height - from.position.y
      const along = Math.sqrt(Math.max(0, long * long - down * down))
      to.position.set(
        from.position.x + Math.sin(aside) * along,
        height,
        from.position.z - Math.cos(aside) * along,
      )
    })
    tails.forEach((bone, i) => {
      const [from, to] = [Math.max(0, i - 1), Math.min(TAIL_PARTS, i + 1)]
      towards.copy(tails[to].position).sub(tails[from].position).normalize()
      bone.quaternion.setFromUnitVectors(BACK, towards)
    })
  }

  return {
    mesh,
    hold(stance) {
      const { rise, pitch, yaw, roll, bodyAside, stretch } = stance
      body.position.set(bodyAside, HIPS.y + rise, HIPS.z)
      body.rotation.set(-pitch, yaw, roll)
      const thin = 1 / Math.sqrt(stretch)
      body.scale.set(thin, thin, stretch)
      body.updateMatrix()
      head.position.set(stance.headAside, stance.headUp, stance.headAhead)
      head.rotation.set(stance.nod, stance.turn, stance.tilt)
      for (const side of SIDES) {
        ears[side].rotation.x = -FLAT.back * stance.ears
        ears[side].scale.x = 1 - (1 - FLAT.narrow) * stance.ears
      }
      const wide = Math.max(1, stance.eyes)
      eyes.scale.set(wide, Math.max(0.06, stance.eyes), wide)
      nose.position.y = HEAD_SIZE * NOSE_AT.y + 0.005 * stance.twitch
      nose.rotation.x = -0.16 * stance.twitch
      holdTail(stance)
      for (const { paw, foot, leg } of paws) {
        const { x, z } = placeOf(paw)
        const { ahead, up, aside, toes } = stance.paws[paw]
        foot.position.set(x + Math.sign(x) * aside, up, z + ahead)
        foot.rotation.x = toes
        leg.position
          .set(x, LEG.top - HIPS.y, z - HIPS.z)
          .applyMatrix4(body.matrix)
        towards.copy(leg.position).sub(foot.position)
        towards.y -= LEG.ankle
        leg.scale.y = towards.length() / (LEG.top - LEG.ankle)
        leg.quaternion.setFromUnitVectors(UP, towards.normalize())
      }
    },
    dispose,
  }
}
