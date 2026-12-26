import { randomFrom } from "@/src/shared/sim/random"
import { Box3, Color, Vector3, type BufferGeometry } from "three"
import { ACROSS, PATTERNS } from "@/src/shared/render/patterns"
import { block, POLISHED, type Area } from "@/src/shared/render/shapes"

/*
 * What the years do to things: the same shapes, in what is left of their colours, and
 * a book under a foot that has got too short.
 */

/** Dust, and what the sun leaves of any colour. */
const BLEACHED = new Color(0xa89a80)
const TARNISHED = new Color(0x7a6a3c)
/** What each piece was painted or stained with, as they come from all over. */
const FINISHES = [0x8a6a4c, 0x6e7a5e, 0x9a7650, 0x8f7f66, 0x7d5a44].map(
  (color) => new Color(color),
)

const layerOf = (pattern: (typeof PATTERNS)[number]) =>
  PATTERNS.indexOf(pattern)
const [PLAIN, WOOD, WORN_WOOD, SPRIGS, THREADBARE] = (
  ["plain", "wood", "wornWood", "sprigs", "threadbare"] as const
).map(layerOf)

const fade = (shape: BufferGeometry, i: number, to: Color, share: number) => {
  const colors = shape.getAttribute("color")
  const { r, g, b } = SPARE.fromBufferAttribute(colors, i).lerp(to, share)
  colors.setXYZ(i, r, g, b)
}
const SPARE = new Color()

/** Cloth that has hung in the sun, with this share of its colour gone. */
export const faded = (shape: BufferGeometry, share = 0.3) => {
  const { count } = shape.getAttribute("position")
  for (let i = 0; i < count; i += 1) fade(shape, i, BLEACHED, share)
  return shape
}

/** Rugs and seats that are worn down to their threads. */
export const threadbare = (shape: BufferGeometry, share: number) => {
  const places = shape.getAttribute("position")
  const surface = shape.getAttribute("surface")
  for (let i = 0; i < places.count; i += 1) {
    fade(shape, i, BLEACHED, share)
    const [x, y, z] = [places.getX(i), places.getY(i), places.getZ(i)]
    const across = ACROSS.threadbare
    surface.setXYZW(i, (x + y) / across, ((z - y) / across) * 2, THREADBARE, 0)
  }
  return shape
}

type Finish = Readonly<{ color: Color; share: number }>

/** Its wood chipped and its brass dull. Whatever else it is made of stays. */
const weathered = (shape: BufferGeometry, { color, share }: Finish) => {
  const surface = shape.getAttribute("surface")
  const scale = ACROSS.wood / ACROSS.wornWood
  for (let i = 0; i < surface.count; i += 1) {
    const [u, v] = [surface.getX(i), surface.getY(i)]
    const [layer, gloss] = [surface.getZ(i), surface.getW(i)]
    if (layer === WOOD) {
      fade(shape, i, color, share)
      surface.setXYZW(i, u * scale, v * scale, WORN_WOOD, gloss * 0.4)
    } else if (layer === PLAIN && gloss === POLISHED) {
      fade(shape, i, TARNISHED, 0.45)
      surface.setW(i, 1.4)
    } else if (layer === SPRIGS) fade(shape, i, BLEACHED, 0.14)
  }
  return shape
}

const boxOf = (shape: BufferGeometry) => {
  shape.computeBoundingBox()
  return shape.boundingBox ?? new Box3()
}

/**
 * A book, thick enough for the foot at its south-east corner to stand on. It
 * is drab, unlike those that guests leave on the floor.
 */
const propFor = (shapes: readonly BufferGeometry[], look: number) => {
  const feet = shapes
    .map((shape) => boxOf(shape))
    .filter(({ min, max }) => {
      const { x, y, z } = max.clone().sub(min)
      return min.y < 0.005 && x < 0.2 && z < 0.2 && y > 0.05
    })
    .map((box) => box.getCenter(new Vector3()))
    .toSorted((a, b) => b.x + b.z - a.x - a.z)
  if (feet.length === 0) return []
  const { x, z } = feet[0]
  const [width, depth] = [0.2, 0.15]
  const lying = (by: number): Area => ({
    ...{ x: by - width / 2, z: by - depth / 2 },
    ...{ width: width - 2 * by, depth: depth - 2 * by },
  })
  const cover = [0x5b4636, 0x4f5446, 0x5e4d4d][Math.floor(look * 3)]
  return [
    block(lying(0), 0, 0.012, cover, 0),
    block(lying(0.008), 0.012, 0.032, 0xe9dcbc, 0),
    block(lying(0), 0.044, 0.012, cover, 0),
  ].map((shape) => shape.rotateY(0.5 * look - 0.1).translate(x, 0, z))
}

/** How likely a part is of another finish than the rest, and a knob is gone. */
const ODD = { part: 0.13, knob: 0.22 }
const KNOB = 0.09

/**
 * A piece of furniture as it has become. Its parts don't quite match, one or the
 * other was taken from something else, and a knob may be gone.
 */
export const aged = (
  shapes: readonly BufferGeometry[],
  seed: number,
  { isPropped = true, isOdd = true } = {},
): BufferGeometry[] => {
  const random = randomFrom(seed)
  random()
  const finish = FINISHES[Math.floor(random() * FINISHES.length)]
  const share = 0.25 + 0.3 * random()
  const prop = isPropped ? propFor(shapes, random()) : []
  const left = shapes.flatMap((shape) => {
    const [odd, other, tint] = [random(), random(), random()]
    const size = boxOf(shape).getSize(new Vector3())
    const surface = shape.getAttribute("surface")
    const isKnob =
      Math.max(size.x, size.y, size.z) < KNOB && surface.getW(0) === POLISHED
    if (isOdd && isKnob && odd < ODD.knob) {
      shape.dispose()
      return []
    }
    const isOther = isOdd && odd < ODD.part
    return [
      weathered(shape, {
        color: isOther ? FINISHES[Math.floor(other * FINISHES.length)] : finish,
        share: isOther ? 0.58 : share + 0.12 * (tint - 0.5),
      }),
    ]
  })
  return [...left, ...prop]
}

/** Whether it is of cloth or leather, and not of wood or brass. */
export const isInCloth = (shape: BufferGeometry) => {
  const surface = shape.getAttribute("surface")
  return surface.getZ(0) === PLAIN && Math.abs(surface.getW(0) - 0.4) < 0.01
}

const DRY = new Color(0x94793a)

/** A plant that nobody waters often: some of its leaves are brown. */
export const withered = (shapes: readonly BufferGeometry[], seed: number) => {
  const random = randomFrom(seed)
  random()
  const [, , ...leaves] = shapes
  for (const leaf of leaves) {
    const share = random() < 0.3 ? 0.85 : 0.15 + 0.2 * random()
    const { count } = leaf.getAttribute("position")
    for (let i = 0; i < count; i += 1) fade(leaf, i, DRY, share)
  }
  return [...shapes]
}

/** A seed for what stands there. */
export const seedOf = ({ x, z }: Area) => Math.round(13 * x + 29 * z) + 11
