import type { BufferGeometry } from "three"
import {
  block,
  BRASS,
  cover,
  join,
  polished,
  rod,
  type Area,
  type Corner3,
} from "@/src/shared/render/shapes"

/*
 * The luggage of guests: a big suitcase with straps, and a small travel bag. Each stands
 * with its middle at the origin, facing south.
 */

const LEATHER = { body: 0x8a4b2f, strap: 0x3f241a }
const CANVAS = { body: 0x3d5a73, strap: 0xc49a62 }
const HANDLE = 0.016
/** How high each is, without its handle. */
const LUGGAGE_HEIGHTS = { suitcase: 0.46, holdall: 0.27 }

const matt = (shape: BufferGeometry) => cover(shape, "plain", 0.3)

/** A block around the middle, this wide and deep. */
const around = (width: number, depth: number, x = 0): Area => ({
  ...{ x: x - width / 2, z: -depth / 2 },
  ...{ width, depth },
})

/** A handle over the middle, this wide. */
const handle = (width: number, top: number, high: number, color: number) => {
  const half = width / 2
  const through: Corner3[] = [
    [-half, top - 0.01, 0],
    [-half * 0.8, top + high, 0],
    [half * 0.8, top + high, 0],
    [half, top - 0.01, 0],
  ]
  return matt(rod(through, HANDLE, color))
}

/** Standing on its long side, with two straps round it, and brass on its corners. */
const suitcase = ({ width, depth }: Area) => {
  const height = LUGGAGE_HEIGHTS.suitcase
  const thick = depth * 0.8
  const strap = (x: number) =>
    matt(
      block(
        around(0.06, thick + 0.016, x),
        ...([0, height + 0.008, LEATHER.strap, 0.02] as const),
      ),
    )
  const corner = (x: number, bottom: number) =>
    polished(
      block(
        around(0.07, thick + 0.012, x),
        ...([bottom, 0.07, BRASS, 0.02] as const),
      ),
    )
  const end = width / 2 - 0.04
  return [
    matt(block(around(width - 0.02, thick), 0, height, LEATHER.body, 0.035)),
    ...[-0.24, 0.24].map((share) => strap(share * width)),
    ...[-end, end].flatMap((x) => [corner(x, 0), corner(x, height - 0.07)]),
    handle(0.2, height, 0.06, LEATHER.strap),
  ]
}

/** A soft one, with two handles in one hand. */
const holdall = ({ width, depth }: Area) => {
  const height = LUGGAGE_HEIGHTS.holdall
  const strap = (x: number) =>
    matt(
      block(
        around(0.045, depth * 0.94, x),
        ...([0, height + 0.006, CANVAS.strap, 0.02] as const),
      ),
    )
  return [
    matt(block(around(width - 0.02, depth * 0.9), 0, height, CANVAS.body, 0.1)),
    ...[-0.22, 0.22].map((share) => strap(share * width)),
    handle(0.26, height, 0.09, CANVAS.strap),
  ]
}

/** So high it stands, in tiles. */
const RAISED = 0.018

/** A piece of luggage on this area. */
export const luggageShape = (
  kind: "suitcase" | "holdall",
  area: Area,
): BufferGeometry => {
  const shapes = kind === "suitcase" ? suitcase(area) : holdall(area)
  return join(shapes).translate(0, RAISED, 0)
}
