import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  MathUtils,
} from "three"
import type { Cooks } from "./cooks"
import { block, cover, glazed, join, paint } from "@/src/shared/render/shapes"

/*
 * Strips of bacon, from raw to burnt: pink with white fat and flat at first, then red-brown
 * and curled up, and then black. They are one shape that is painted, and as high as they curl.
 */

const { smoothstep, lerp } = MathUtils

const STRIP = { long: 0.36, wide: 0.075, bends: 18, waves: 3.5 }
const CURL = { raw: 0.14, done: 1, burnt: 1.35, height: 0.034 }
/** Across a strip, from the back: whether it is fat, and how much of it that is. */
const LANES = [
  { isFat: false, wide: 0.3 },
  { isFat: true, wide: 0.22 },
  { isFat: false, wide: 0.28 },
  { isFat: true, wide: 0.2 },
] as const

const COLORS = {
  lean: {
    raw: new Color(0xe0596a),
    done: new Color(0xa02c18),
    burnt: new Color(0x17100e),
  },
  fat: {
    raw: new Color(0xffe3dc),
    done: new Color(0xeeb060),
    burnt: new Color(0x33211a),
  },
} as const

/** One, with its lanes, around its middle. The curl is upwards from the floor. */
const strip = (long: number, wide: number, phase: number): BufferGeometry[] => {
  const heightAt = (share: number) =>
    CURL.height *
    (0.5 + 0.5 * Math.sin(2 * Math.PI * STRIP.waves * share + phase))
  let from = -wide / 2
  return LANES.map((lane) => {
    const [back, front] = [from, from + lane.wide * wide]
    from = front
    const corners = Array.from({ length: STRIP.bends }, (_, i) => {
      const [one, two] = [i / STRIP.bends, (i + 1) / STRIP.bends]
      const [west, east] = [(one - 0.5) * long, (two - 0.5) * long]
      const [a, b] = [heightAt(one), heightAt(two)]
      return [
        ...[west, a, back, west, a, front, east, b, front],
        ...[west, a, back, east, b, front, east, b, back],
      ]
    }).flat()
    const shape = new BufferGeometry().setAttribute(
      "position",
      new BufferAttribute(new Float32Array(corners), 3),
    )
    shape.computeVertexNormals()
    return cover(
      paint(shape, lane.isFat ? 0xffffff : 0x000000),
      ...(["plain", 0.6] as const),
    )
  })
}

const colorOf = (
  into: Color,
  isFat: boolean,
  { done, burns }: Pick<Cooks, "done" | "burns">,
) => {
  const { raw, done: ready, burnt } = COLORS[isFat ? "fat" : "lean"]
  return into
    .lerpColors(raw, ready, smoothstep(done, 0.1, 1))
    .lerp(burnt, smoothstep(burns, 0.25, 1))
}

/** Several strips behind each other as one shape, on what is under them, and how to show them. */
export const createBacon = (count: number, size = 1) => {
  const strips = Array.from({ length: count }, (_, i) =>
    strip(size * STRIP.long * (1 - 0.18 * i), size * STRIP.wide, 1.7 * i).map(
      (lane) => lane.translate((i % 2) * 0.02, 0, i * size * 0.085),
    ),
  ).flat()
  const shape = join(strips)
  const colors = (shape.getAttribute("color") as BufferAttribute).setUsage(
    DynamicDrawUsage,
  )
  const isFat = Array.from({ length: colors.count }, (_, i) =>
    Boolean(colors.getX(i)),
  )
  const color = new Color()
  /** Paints them, and says how high they are to be scaled. */
  const show = (cooks: Pick<Cooks, "done" | "burns">): number => {
    const [lean, fat] = [false, true].map((each) => {
      const { r, g, b } = colorOf(color, each, cooks)
      return [r, g, b] as const
    })
    for (let i = 0; i < colors.count; i += 1)
      colors.setXYZ(i, ...(isFat[i] ? fat : lean))
    colors.needsUpdate = true
    return lerp(
      lerp(CURL.raw, CURL.done, smoothstep(cooks.done, 0.3, 1)),
      CURL.burnt,
      cooks.burns,
    )
  }
  show({ done: 0, burns: 0 })
  return { shape, show }
}

/** Some that stay as they are, so far along. */
export const stillBacon = (
  count: number,
  size: number,
  cooks: Pick<Cooks, "done" | "burns">,
): BufferGeometry => {
  const { shape, show } = createBacon(count, size)
  return shape.scale(1, show(cooks), 1)
}

/** Raw strips on a small board, for beside the cooker. */
export const rawBacon = (): BufferGeometry =>
  join([
    glazed(
      block(
        { x: -0.12, z: -0.17, width: 0.24, depth: 0.32 },
        ...([0, 0.02, 0xf4ead2, 0.008] as const),
      ),
    ),
    stillBacon(3, 0.62, { done: 0, burns: 0 }).translate(-0.005, 0.024, -0.075),
  ])
