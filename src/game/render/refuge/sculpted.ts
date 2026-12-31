import { BufferAttribute, BufferGeometry, Color, SphereGeometry } from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import {
  moveWith,
  withFace,
  type Joint,
  type Share,
} from "@/src/shared/render/figures"
import { BODY, HEAD, SIDES, signOf } from "@/src/shared/render/stance"

/*
 * People who were sculpted in Blender, by scripts/people: small and tired, of clay and wool. Each file
 * has a line that says which parts it is of, and then the corners of all of them.
 */

type Parts = Readonly<{
  parts: readonly (readonly [goesWith: string, corners: number])[]
  corners: number
  index: number
  /** Where their left eye is, how big, and the colour of what shuts over it. */
  face: Readonly<{
    eye: readonly [x: number, y: number, z: number]
    big: number
    skin: number
  }>
}>

const within = (share: number) => Math.min(1, Math.max(0, share))
/** How far up and down from it the cloth goes round a bend. */
const SOFT = 0.06
/** They were sculpted with their arms a little out, so that much of it is taken back. */
const IN = 0.17

const bent =
  (upper: Joint, lower: Joint, bends: number) =>
  (_: number, height: number): Share => {
    const part = within((bends + SOFT - height) / (2 * SOFT))
    return [
      [upper, 1 - part],
      [lower, part],
    ]
  }
/** The skirt of a coat gives way to the legs, and the rest goes by the body. */
const coat = (x: number, height: number): Share => {
  const gives = 0.8 * within((BODY.hip.y + 0.04 - height) / 0.2)
  const left = within(0.5 + x / 0.2)
  return [
    ["body", 1 - gives],
    ["leftThigh", gives * left],
    ["rightThigh", gives * (1 - left)],
  ]
}
const ELBOW = BODY.shoulder.y - BODY.arm.upper
const KNEE = BODY.hip.y - BODY.leg.upper
const SHARES: Readonly<Record<string, Parameters<typeof moveWith>[1]>> = {
  ...{ head: "head", body: "body", satchel: "body", coat },
  leftArm: bent("leftArm", "leftForearm", ELBOW),
  rightArm: bent("rightArm", "rightForearm", ELBOW),
  leftLeg: bent("leftThigh", "leftShin", KNEE),
  rightLeg: bent("rightThigh", "rightShin", KNEE),
  ...{ leftFoot: "leftFoot", rightFoot: "rightFoot" },
  ...{ leftEye: "leftEye", rightEye: "rightEye" },
  ...{ leftBrow: "leftBrow", rightBrow: "rightBrow" },
}

/** An arm, turned in about its shoulder. */
const hang = (shape: BufferGeometry, sign: number) => {
  const { x, y } = BODY.shoulder
  return shape
    .translate(-sign * x, -y, 0)
    .rotateZ(-sign * IN)
    .translate(sign * x, y, 0)
}

/** The diner and the town are darker than where they were painted. */
const LIGHTER = 1.75
/** What is light already gets little lighter, or a fire would leave nothing of it to see. */
const lit = (stored: number) => {
  const value = stored ** 1.75
  return (LIGHTER * value) / (1 + (LIGHTER - 1) * value)
}

/** How an eye is turned to its side, how flat it is, and how high half of it is. */
const EYE = { turn: 0.3, flat: 0.472, high: 0.036 }
/** The middle of a brow, from that of its eye. */
const BROW = { x: 0.002, up: 0.09, ahead: 0.01 }

/** What shuts over the eyes: it turns on their middle, and is inside the head while they are open. */
const lidsOf = ({ eye: [x, y, z], big, skin }: Parts["face"]) =>
  SIDES.map((side) => {
    const [sign, high] = [signOf(side), 1.1 * EYE.high * big]
    const lid = new SphereGeometry(1, 14, 8, 0, Math.PI)
      .scale(0.92 * high, high, high * EYE.flat)
      .rotateY(sign * EYE.turn)
      .translate(sign * x, y, z)
      .deleteAttribute("uv")
    const { count } = lid.getAttribute("position")
    const { r, g, b } = new Color(skin)
    const color = [r, g, b].map((v) => lit(Math.sqrt(0.9 * v)))
    const colors = Array.from({ length: count }, () => color).flat()
    lid
      .setAttribute("color", new BufferAttribute(new Float32Array(colors), 3))
      .setAttribute(
        "surface",
        new BufferAttribute(new Float32Array(count * 4), 4),
      )
    return moveWith(lid, `${side}Lid`)
  })

/** One part of them, with corners of its own. */
type Part = Readonly<{ goesWith: string; from: number; many: number }>

/** Puts together what is in such a file. */
export const sculpted = (file: ArrayBuffer): BufferGeometry => {
  const long = new DataView(file).getUint32(0, true)
  const { parts, corners, index, face } = JSON.parse(
    new TextDecoder().decode(new Uint8Array(file, 4, long)),
  ) as Parts
  let at = 4 + long
  const next = (bytes: number) => {
    const from = at
    at += Math.ceil(bytes / 4) * 4
    return from
  }
  const places = new Uint16Array(file, next(corners * 6), corners * 3)
  const ways = new Int8Array(file, next(corners * 3), corners * 3)
  const colors = new Uint8Array(file, next(corners * 3), corners * 3)
  const order = new Uint16Array(file, next(index * 2), index)
  const all: Record<
    "position" | "normal" | "color" | "skinWeight",
    Float32Array
  > = {
    position: Float32Array.from(
      places,
      (v, i) => v / 40_000 - (i % 3 === 1 ? 0.05 : 0.5),
    ),
    normal: Float32Array.from(ways, (v) => v / 127),
    color: Float32Array.from(colors, (v) => lit(v / 255)),
    skinWeight: new Float32Array(corners * 4),
  }
  const joints = new Uint8Array(corners * 4)
  const cut = ({ from, many }: Part, name: "position" | "normal") =>
    new BufferAttribute(all[name].subarray(from * 3, (from + many) * 3), 3)
  let from = 0
  for (const [goesWith, many] of parts) {
    const part = { goesWith, from, many }
    const shape = new BufferGeometry()
      .setAttribute("position", cut(part, "position"))
      .setAttribute("normal", cut(part, "normal"))
    if (goesWith.endsWith("Arm")) hang(shape, goesWith === "leftArm" ? 1 : -1)
    moveWith(shape, SHARES[goesWith])
    joints.set(shape.getAttribute("skinIndex").array, from * 4)
    all.skinWeight.set(shape.getAttribute("skinWeight").array, from * 4)
    from += many
  }
  const shape = new BufferGeometry()
    .setAttribute("position", new BufferAttribute(all.position, 3))
    .setAttribute("normal", new BufferAttribute(all.normal, 3))
    .setAttribute("color", new BufferAttribute(all.color, 3))
    .setAttribute(
      "surface",
      new BufferAttribute(new Float32Array(corners * 4), 4),
    )
    .setAttribute("skinIndex", new BufferAttribute(joints, 4))
    .setAttribute("skinWeight", new BufferAttribute(all.skinWeight, 4))
    .setIndex(new BufferAttribute(order, 1))
  const [x, y, z] = face.eye
  return withFace(mergeGeometries([shape, ...lidsOf(face)]), {
    eye: {
      ...{ x, up: y - HEAD.y, ahead: z, turn: EYE.turn, flat: EYE.flat },
    },
    brow: [x + BROW.x, y + BROW.up, z + BROW.ahead],
  })
}
