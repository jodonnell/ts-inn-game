import {
  Bone,
  BufferAttribute,
  MeshDepthMaterial,
  Skeleton,
  SkinnedMesh,
  Sphere,
  Vector3,
  type BufferGeometry,
  type Material,
  type Object3D,
} from "three"
import {
  BODY,
  FACE,
  HEAD,
  onFace,
  SIDES,
  signOf,
  type Arm,
  type Leg,
  type Side,
} from "./stance"
import type { Stance } from "./stance"
import { replaceIn } from "./shaders"

/*
 * People's shapes and their joints. Each is a single mesh whose corners go along
 * with the joints, so that a person is drawn at once, in shadows too.
 */

export const JOINTS = [
  ...(["body", "head", "leftArm", "leftForearm", "rightArm"] as const),
  ...(["rightForearm", "leftThigh", "leftShin", "leftFoot"] as const),
  ...(["rightThigh", "rightShin", "rightFoot"] as const),
  // Of the face
  ...(["leftEye", "leftLid", "rightEye", "rightLid"] as const),
  ...(["leftBrow", "rightBrow"] as const),
  ...(["corners", "gape"] as const),
] as const
export type Joint = (typeof JOINTS)[number]

const ANKLE = BODY.hip.y - BODY.leg.upper - BODY.leg.lower

/** How much a corner goes along with each of up to four joints: 1 in all. */
export type Share = readonly (readonly [Joint, number])[]

/** Has a shape go along with a joint, or each corner of it as `share` says. */
export const moveWith = (
  shape: BufferGeometry,
  share: Joint | ((x: number, height: number) => Share),
) => {
  const places = shape.getAttribute("position")
  const { count } = places
  const joints = new Uint8Array(count * 4)
  const weights = new Float32Array(count * 4)
  for (let i = 0; i < count; i += 1) {
    const each: Share =
      typeof share === "string"
        ? [[share, 1]]
        : share(places.getX(i), places.getY(i))
    each.forEach(([joint, part], by) => {
      joints[i * 4 + by] = JOINTS.indexOf(joint)
      weights[i * 4 + by] = part
    })
  }
  return shape
    .setAttribute("skinIndex", new BufferAttribute(joints, 4))
    .setAttribute("skinWeight", new BufferAttribute(weights, 4))
}

/** How they stand while nothing is moved: upright, with arms straight down. */
const makeJoints = () => {
  const at = (x: number, y: number, parent?: Bone) => {
    const bone = new Bone()
    bone.position.set(x, y, 0)
    parent?.add(bone)
    return bone
  }
  const { hip, leg, shoulder, arm, neck } = BODY
  const body = at(0, hip.y)
  // Turns first, and then leans that way.
  body.rotation.order = "YXZ"
  const head = at(0, neck - hip.y, body)
  head.rotation.order = "YXZ"
  const arms = Object.fromEntries(
    SIDES.map((side) => {
      const upper = at(signOf(side) * shoulder.x, shoulder.y - hip.y, body)
      return [side, { upper, lower: at(0, -arm.upper, upper) }]
    }),
  ) as Record<Side, { upper: Bone; lower: Bone }>
  const legs = Object.fromEntries(
    SIDES.map((side) => {
      const x = signOf(side) * hip.x
      const upper = at(x, hip.y)
      return [
        side,
        { upper, lower: at(0, -leg.upper, upper), foot: at(x, ANKLE) },
      ]
    }),
  ) as Record<Side, { upper: Bone; lower: Bone; foot: Bone }>
  const inFace = (turn: number, up: number) => {
    const bone = new Bone()
    const [x, y, z] = onFace(turn, up)
    bone.position.set(x, y - neck, z)
    head.add(bone)
    return bone
  }
  const { eye, brow, mouth } = FACE
  /** An eye, as flat as it is, and what its lid turns on. */
  const eyeOf = (side: Side) => {
    const socket = new Bone()
    socket.position.set(signOf(side) * eye.x, HEAD.y + eye.up - neck, eye.ahead)
    socket.rotation.y = signOf(side) * eye.turn
    socket.scale.z = eye.flat
    head.add(socket)
    const lid = new Bone()
    socket.add(lid)
    return { socket, lid }
  }
  const face = {
    eyes: { left: eyeOf("left"), right: eyeOf("right") },
    brows: {
      left: inFace(brow.turn, brow.up),
      right: inFace(-brow.turn, brow.up),
    },
    corners: inFace(0, mouth.up),
    gape: inFace(0, mouth.up),
  }
  const list: Record<Joint, Bone> = {
    ...{ body, head },
    ...{ leftArm: arms.left.upper, leftForearm: arms.left.lower },
    ...{ rightArm: arms.right.upper, rightForearm: arms.right.lower },
    ...{ leftThigh: legs.left.upper, leftShin: legs.left.lower },
    ...{ rightThigh: legs.right.upper, rightShin: legs.right.lower },
    ...{ leftFoot: legs.left.foot, rightFoot: legs.right.foot },
    ...{ leftBrow: face.brows.left, rightBrow: face.brows.right },
    ...{ leftEye: face.eyes.left.socket, leftLid: face.eyes.left.lid },
    ...{ rightEye: face.eyes.right.socket, rightLid: face.eyes.right.lid },
    ...{ corners: face.corners, gape: face.gape },
  }
  return {
    ...{ body, head, arms, legs, face },
    all: JOINTS.map((name) => list[name]),
    /** Those that hang from nothing but the person. */
    roots: [
      body,
      ...SIDES.flatMap((side) => [legs[side].upper, legs[side].foot]),
    ],
  }
}

/**
 * Has a material bend its shapes with these joints, as 16 numbers for each.
 * three.js would give them to the shader in a texture, which takes about 1 ms
 * of a frame to send anew. As numbers they are nearly free, but then everyone
 * needs materials of their own. They all have one shader.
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
  material.customProgramCacheKey = () => `joints ${ownKey}`
  return material
}

/** How far back the lid of an eye is turned: shut, and with nothing seen of it. */
export const LID = { shut: 0.26, open: 1.14 * Math.PI }

/** How far a limb of two parts bends to be only so long from end to end. */
const bendFor = (upper: number, lower: number, length: number) => {
  const cos = (length ** 2 - upper ** 2 - lower ** 2) / (2 * upper * lower)
  return Math.acos(Math.min(1, Math.max(-1, cos)))
}

const AXES = {
  x: new Vector3(1, 0, 0),
  y: new Vector3(0, 1, 0),
  z: new Vector3(0, 0, 1),
}

/** What only those who sleep do. */
type Swelling = Readonly<{
  /** How much bigger their chest is than ever, for a deep breath. */
  swells?: number
  /** How far their right eye is open, if not as far as the left one. */
  winks?: number
}>

export type Figure = Readonly<{
  mesh: SkinnedMesh
  /** Puts the joints this way. */
  hold: (stance: Stance, more?: Swelling) => void
  /** Where the middle of a hand is now, once the joints have been worked out. */
  handAt: (side: Side, to: Vector3) => Vector3
  /** The joints of both forearms, for what someone holds to go along with. */
  forearms: Readonly<Record<Side, Object3D>>
  /** The joint of their neck, for what goes along with their head. */
  head: Object3D
  /** The joint of their hips, for what goes along with their chest. */
  body: Object3D
  dispose: () => void
}>

export const createFigure = (
  shape: BufferGeometry,
  /** For nobody but them, as it bends with their joints from now on. */
  material: Material,
  /** How big their head is, as a share of its usual size. */
  headSize = 1,
): Figure => {
  const mesh = new SkinnedMesh(shape, material)
  const { body, head, arms, legs, face, all, roots } = makeJoints()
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
  // Wherever their hands may reach.
  mesh.boundingSphere = new Sphere(new Vector3(0, 0.8, 0), 1.3)

  const holdArm = (side: Side, { forward, out, reach, elbow }: Arm) => {
    const { upper, lower } = BODY.arm
    const bend = bendFor(upper, lower, reach * (upper + lower))
    // How far ahead of the upper arm the hand is, which is taken back first.
    const lead = Math.atan2(
      lower * Math.sin(bend),
      upper + lower * Math.cos(bend),
    )
    const sign = signOf(side)
    arms[side].upper.quaternion
      .setFromAxisAngle(AXES.x, -forward)
      .multiply(turn.setFromAxisAngle(AXES.z, sign * out))
      .multiply(turn.setFromAxisAngle(AXES.y, -sign * elbow))
      .multiply(turn.setFromAxisAngle(AXES.x, lead))
    arms[side].lower.rotation.x = -bend
  }
  const turn = arms.left.upper.quaternion.clone()

  const holdLeg = (side: Side, { ahead, up, toes }: Leg, rise: number) => {
    const { upper, lower } = BODY.leg
    const { upper: thigh, lower: shin, foot } = legs[side]
    foot.position.y = ANKLE + up
    foot.position.z = ahead
    foot.rotation.x = toes
    const down = BODY.hip.y + rise - ANKLE - up
    const far = Math.hypot(down, ahead)
    const bend = bendFor(upper, lower, far)
    const lead = Math.atan2(
      lower * Math.sin(bend),
      upper + lower * Math.cos(bend),
    )
    thigh.position.y = BODY.hip.y + rise
    thigh.rotation.x = -Math.atan2(ahead, down) - lead
    // Trousers give a little where the legs are too short for a stride.
    thigh.scale.y = Math.max(1, far / (upper + lower))
    shin.rotation.x = bend
  }

  const at = {
    brow: face.brows.left.position.y,
    corner: face.corners.position.y,
  }
  const holdFace = (
    { eyes: both, brows, worry, smile, open }: Stance["face"],
    right: number,
  ) => {
    for (const side of SIDES) {
      const eyes = side === "right" ? right : both
      // Open, a lid is turned all the way back over the eye, into the head.
      const { socket, lid } = face.eyes[side]
      lid.rotation.x = -LID.shut - (LID.open - LID.shut) * Math.min(1, eyes)
      // In a fright they swell.
      const wide = 1 + 0.6 * Math.max(0, eyes - 1)
      socket.scale.set(wide, wide, wide * FACE.eye.flat)
      const { position, rotation } = face.brows[side]
      position.y = at.brow + 0.025 * brows
      rotation.z = -signOf(side) * 0.5 * worry
    }
    face.corners.position.y = at.corner + 0.026 * smile
    // It is never quite shut.
    face.gape.scale.set(1 + 0.08 * open, 1 + 0.32 * open, 1)
  }

  return {
    mesh,
    hold(stance, { swells = 0, winks = stance.face.eyes } = {}) {
      const size = 1 + swells
      body.scale.setScalar(size)
      head.scale.setScalar(headSize / size)
      for (const side of SIDES) arms[side].upper.scale.setScalar(1 / size)
      const { lean, twist, roll, rise } = stance.body
      body.position.y = BODY.hip.y + rise
      body.rotation.set(lean, twist, roll)
      const { turn: aside, nod, tilt } = stance.head
      head.rotation.set(nod, aside, tilt)
      holdFace(stance.face, winks)
      for (const side of SIDES) {
        holdArm(side, stance.arms[side])
        holdLeg(side, stance.legs[side], rise)
      }
    },
    handAt: (side, to) =>
      arms[side].lower.localToWorld(to.set(0, -BODY.arm.lower, 0)),
    ...{ body, head },
    forearms: { left: arms.left.lower, right: arms.right.lower },
    dispose() {
      for (const each of [skeleton, material, shadow]) each.dispose()
    },
  }
}
