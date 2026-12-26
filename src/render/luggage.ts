import type { BufferGeometry } from "three"
import type { LuggageKind } from "@/src/sim/luggage"
import type { Signed } from "./keys"
import { numberOf } from "./keys"
import { onRug } from "./rugs"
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
 * with its middle at the origin, facing south, and has a tag in the color of the key of the
 * room that it goes to, with the number of that.
 */

const LEATHER = { body: 0x8a4b2f, strap: 0x3f241a }
const CANVAS = { body: 0x3d5a73, strap: 0xc49a62 }
const HANDLE = 0.016
/** How high each is, without its handle. */
export const LUGGAGE_HEIGHTS = { suitcase: 0.46, holdall: 0.27 }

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

/** What guests have packed: folded, in piles. */
export const CLOTHES = [0xeadfc6, 0xa8443c, 0x6b8a62] as const

/** So many things one on another, each a little smaller than that below. */
const pile = (
  { x, z, width, depth }: Area,
  bottom: number,
  colors: readonly number[],
) =>
  colors.map((color, i) => {
    const off = 0.012 * i
    return matt(
      block(
        {
          ...{ x: x + off, z: z + off },
          ...{ width: width - 2 * off, depth: depth - 2 * off },
        },
        ...([bottom + i * 0.05, 0.055, color, 0.02] as const),
      ),
    )
  })

/** Flat on the floor, with its lid up against whatever is behind it. */
const openSuitcase = ({ width, depth }: Area) => {
  const [high, lid] = [0.15, 0.05]
  const back = -depth / 2 + 0.01
  const wide = width - 0.02
  const front = depth * 0.8
  const inside: Area = {
    ...{ x: -wide / 2 + 0.05, z: back + lid + 0.03 },
    ...{ width: wide - 0.1, depth: front / 2 - back - lid - 0.07 },
  }
  const half = inside.width / 2 - 0.02
  const [pale, red, green] = CLOTHES
  const right = { ...inside, x: inside.x + half + 0.04, width: half }
  const panel = { x: -wide / 2, z: back, width: wide, depth: lid }
  const lining = {
    ...{ x: panel.x + 0.04, z: back + lid - 0.005 },
    ...{ width: wide - 0.08, depth: 0.012 },
  }
  const base = { ...panel, depth: front / 2 - back }
  return [
    matt(block(base, 0, high, LEATHER.body, 0.03)),
    matt(block(inside, high - 0.01, 0.016, LEATHER.strap, 0.005)),
    matt(block(panel, 0.1, 0.34, LEATHER.body, 0.025)),
    matt(block(lining, 0.16, 0.24, CANVAS.strap, 0.005)),
    ...pile({ ...inside, width: half }, high, [green, pale]),
    ...pile(right, high, [pale, red]),
  ]
}

/** With its mouth wide open, and what was on top half out of it. */
const openHoldall = ({ width, depth }: Area) => {
  const height = 0.2
  const mouth = around(width * 0.76, depth * 0.56)
  const [pale, red, green] = CLOTHES
  const third = mouth.width / 3
  const part = (i: number) => ({
    ...mouth,
    x: mouth.x + i * third,
    width: third,
  })
  return [
    matt(
      block(around(width - 0.02, depth * 0.9), 0, height, CANVAS.body, 0.07),
    ),
    matt(block(mouth, height - 0.02, 0.028, CANVAS.strap, 0.01)),
    ...pile(part(0), height - 0.01, [green, green]),
    ...pile(part(1), height - 0.01, [red]),
    ...pile(part(2), height - 0.01, [pale, pale]),
  ]
}

/** The tag that hangs down its front, with the number of the room. */
const tag = (
  { color, label }: Pick<Signed, "color" | "label">,
  front: number,
  top: number,
) => {
  const [wide, tall] = [0.19, 0.17]
  return [
    block(
      { x: -wide / 2, z: front - 0.02, width: wide, depth: 0.035 },
      ...([top - tall, tall, color, 0.012] as const),
    ),
    ...numberOf(label, [0, top - tall / 2, front + 0.018], 0.11, 0xfdf6e3),
  ]
}

/** A piece of luggage on this area, with a tag once it is known where it goes. */
export const luggageShape = (
  kind: LuggageKind,
  area: Area,
  sign: Pick<Signed, "color" | "label"> | null,
  /** Its guest has unpacked it: see unpacking.ts. */
  isOpen = false,
): BufferGeometry => {
  const isBig = kind === "suitcase"
  const shapes = isBig
    ? (isOpen ? openSuitcase : suitcase)(area)
    : (isOpen ? openHoldall : holdall)(area)
  const front = (area.depth / 2) * (isBig ? 0.8 : 0.9)
  return onRug(
    join([
      ...shapes,
      ...(sign ? tag(sign, front, isOpen ? 0.19 : isBig ? 0.38 : 0.23) : []),
    ]),
  )
}
