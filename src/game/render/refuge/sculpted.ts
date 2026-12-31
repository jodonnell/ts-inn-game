import { BufferAttribute, BufferGeometry } from "three"
import { moveWith, type Joint, type Share } from "@/src/shared/render/figures"
import { BODY } from "@/src/shared/render/stance"
import walker from "./walker.bin?url"

/*
 * People who were sculpted in Blender, by scripts/people: small and tired, of clay and wool. Each file
 * has a line that says which parts it is of, and then the corners of all of them.
 */

type Parts = Readonly<{
  parts: readonly (readonly [goesWith: string, corners: number])[]
  corners: number
  index: number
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

/** One part of them, with corners of its own. */
type Part = Readonly<{ goesWith: string; from: number; many: number }>

/** Puts together what is in such a file. */
export const sculpted = (file: ArrayBuffer): BufferGeometry => {
  const long = new DataView(file).getUint32(0, true)
  const { parts, corners, index } = JSON.parse(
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
    color: Float32Array.from(colors, (v) => LIGHTER * (v / 255) ** 1.75),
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
  return new BufferGeometry()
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
}

const file = await fetch(walker).then((each) => each.arrayBuffer())
export const makeWalker = () => sculpted(file)
