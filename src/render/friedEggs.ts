import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  MathUtils,
} from "three"
import { ball, join } from "@/src/shared/render/shapes"

/*
 * Two eggs in a pan, from raw to burnt, as one shape for their whites and one for their
 * yolks. Whites are clear and runny at first. They spread, and turn white from the edge.
 * Once they are ready that is golden. From there on they turn brown, and then black.
 */

const { smoothstep, lerp } = MathUtils

/** How far they are: 1 is ready, and then 1 is burnt. */
export type Frying = Readonly<{ done: number; burns: number }>
export const BURNT_EGGS: Frying = { done: 1, burns: 1 }

/** How far their whites reach once they are done, in tiles, and how thick they are. */
const REACH = 0.265
const THICK = 0.034
const [RINGS, SIDES] = [12, 40]
const YOLKS = [
  { x: -0.095, z: -0.04 },
  { x: 0.1, z: 0.045 },
]
const YOLK = 0.074

const COLORS = {
  // The pan is seen through it.
  clear: new Color(0x868c86),
  white: new Color(0xfffdf3),
  gold: new Color(0xe09a2c),
  brown: new Color(0x6e3c14),
  black: new Color(0x120d0b),
  rawYolk: new Color(0xd99a2b),
  yolk: new Color(0xffa406),
}

/** Their outline is that of two eggs that have run into each other. */
const outlineAt = (turn: number) =>
  0.86 +
  0.09 * Math.cos(2 * (turn - 0.42)) +
  0.035 * Math.sin(3 * turn + 1) +
  0.025 * Math.sin(5 * turn)

/** What each corner of the whites is painted, so far out from 0 to 1. */
const paintWhite = (into: Color, out: number, { done, burns }: Frying) => {
  // Both begin at the edge, and get to the middle.
  const isSet = 1.25 * smoothstep(done, 0.05, 1)
  into.lerpColors(
    COLORS.clear,
    COLORS.white,
    smoothstep(out, 1 - isSet, 1.25 - isSet),
  )
  const rim = smoothstep(done, 0.88, 1) * smoothstep(out, 0.76, 0.94)
  into.lerp(COLORS.gold, rim)
  if (burns <= 0) return into
  const browned = 1.6 * smoothstep(burns, 0.1, 1)
  into.lerp(COLORS.brown, smoothstep(out, 1 - browned, 1.6 - browned))
  const charred = 1.6 * smoothstep(burns, 0.55, 1)
  return into.lerp(COLORS.black, smoothstep(out, 1 - charred, 1.6 - charred))
}

const paintYolk = (into: Color, { done, burns }: Frying) =>
  into
    .lerpColors(COLORS.rawYolk, COLORS.yolk, smoothstep(done, 0.3, 1))
    .lerp(COLORS.brown, smoothstep(burns, 0.5, 0.9))
    .lerp(COLORS.black, smoothstep(burns, 0.72, 1))

const listOf = (count: number, size: number) =>
  new BufferAttribute(new Float32Array(count * size), size).setUsage(
    DynamicDrawUsage,
  )

/** Both shapes, around the middle of the floor of the pan. */
export const createFriedEggs = () => {
  const count = 1 + RINGS * SIDES
  const cornerAt = (ring: number, side: number) =>
    ring === 0 ? 0 : 1 + (ring - 1) * SIDES + (side % SIDES)
  const corners = Array.from({ length: RINGS }, (_, ring) =>
    Array.from({ length: SIDES }, (__, side) => {
      const [a, b] = [cornerAt(ring, side), cornerAt(ring, side + 1)]
      const [c, d] = [cornerAt(ring + 1, side), cornerAt(ring + 1, side + 1)]
      return ring === 0 ? [a, d, c] : [a, b, d, a, d, c]
    }).flat(),
  ).flat()
  const [places, normals] = [listOf(count, 3), listOf(count, 3)]
  const [colors, surfaces] = [listOf(count, 3), listOf(count, 4)]
  const whites = new BufferGeometry()
    .setIndex(corners)
    .setAttribute("position", places)
    .setAttribute("normal", normals)
    .setAttribute("color", colors)
    .setAttribute("surface", surfaces)
  const yolks = join(YOLKS.map((spot) => ball(spot, 0, YOLK, 0, 0.75)))
  const yolkColors = yolks.getAttribute("color") as BufferAttribute
  const yolkSurfaces = yolks.getAttribute("surface") as BufferAttribute
  const color = new Color()

  const show = (frying: Frying) => {
    const { done, burns } = frying
    const spread = lerp(0.62, 1, smoothstep(done, 0, 0.8))
    // They shrink a little as they burn.
    const reach = REACH * spread * lerp(1, 0.93, smoothstep(burns, 0.4, 1))
    const thick = THICK * lerp(0.35, 1, done)
    // Wet, and then crisp
    const gloss = lerp(lerp(2.4, 0.9, done), 0, smoothstep(burns, 0.2, 0.9))
    for (let i = 0; i < count; i += 1) {
      const ring = i === 0 ? 0 : 1 + Math.floor((i - 1) / SIDES)
      const out = ring / RINGS
      const turn = (((i - 1) % SIDES) / SIDES) * 2 * Math.PI
      const far = out * reach * outlineAt(turn)
      const [x, z] = [far * Math.cos(turn), far * Math.sin(turn)]
      const steep = 0.9 * out ** 3 * done
      const long = Math.hypot(steep, 1)
      places.setXYZ(i, x, 0.003 + thick * (1 - out ** 4), z)
      normals.setXYZ(
        ...([i, (steep * Math.cos(turn)) / long, 1 / long] as const),
        (steep * Math.sin(turn)) / long,
      )
      paintWhite(color, out, frying)
      colors.setXYZ(i, color.r, color.g, color.b)
      surfaces.setW(i, gloss)
    }
    paintYolk(color, frying)
    for (let i = 0; i < yolkColors.count; i += 1) {
      yolkColors.setXYZ(i, color.r, color.g, color.b)
      yolkSurfaces.setW(i, 1.2 * gloss)
    }
    for (const each of [places, normals, colors, surfaces])
      each.needsUpdate = true
    yolkColors.needsUpdate = yolkSurfaces.needsUpdate = true
  }
  show({ done: 0, burns: 0 })
  return { whites, yolks, show }
}

/** How high the middle of the yolks is, and how flat they are: they stand up as they get done. */
export const yolksAt = ({ done, burns }: Frying) => ({
  up: 0.6 * THICK * lerp(0.4, 1, done),
  high: lerp(0.55, 1, done) * lerp(1, 0.6, smoothstep(burns, 0.5, 1)),
})

/** Both as one shape that stays as it is. */
export const stillEggs = (frying: Frying): BufferGeometry => {
  const { whites, yolks, show } = createFriedEggs()
  show(frying)
  const { up, high } = yolksAt(frying)
  const all = join([
    whites.toNonIndexed(),
    yolks.scale(1, high, 1).translate(0, up, 0),
  ])
  whites.dispose()
  return all
}
