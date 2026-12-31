import {
  BoxGeometry,
  BufferAttribute,
  CanvasTexture,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from "three"
import {
  ARROWS,
  COLOURS,
  LONG,
  SIGNS,
  type ClueKind,
  type Puzzle,
} from "@/src/game/sim/spotter/clues"
import { boardAt } from "@/src/game/sim/spotter/lock"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { TILE } from "@/src/outside/town/sim/place"
import { ARROW_MARKS, SIGN_MARKS } from "./marks"

/*
 * What the code is made of, as things that stand about in the town: each clue is four of them in a row,
 * from left to right for who looks. They are as bright in the dark, or nobody could tell the colours.
 */

/** Of these none is as bright as another that weak colour vision takes for it. */
export const HUES: Readonly<Record<(typeof COLOURS)[number], number>> = {
  ...{ red: 0xb8241e, yellow: 0xffdc48, green: 0x2cb88c, blue: 0x3b78e0 },
}
const [WOOD, POST] = [0xcfb78a, 0x5a4030]
/** One lighter and one darker, by turns, for them to be counted. */
const CRATES = [0xc99a62, 0x8f6238] as const
/** How far apart they stand, in tiles. */
const APART = 0.8
/** How high a plank and what is painted on it are: higher than wide, as one looks down on them. */
const [PLANK, PAINT] = [0.98, 0.9]
/** and where their middle is. */
const PLANK_AT = 1.12
/** How bright each side of a box is: to the east and west, above, below, and to the front and back. */
const SIDES = [0.5, 0.5, 1, 0.3, 0.74, 0.4] as const
/** The size of the picture that a mark is painted on. */
const PIXELS = 128

type Box = Readonly<{
  at: readonly [x: number, y: number, z: number]
  size: readonly [x: number, y: number, z: number]
  color: number
}>
const boxOf = ({ at, size, color }: Box) => {
  const shape = new BoxGeometry(...size).toNonIndexed().translate(...at)
  const { count } = shape.getAttribute("position")
  const colors = new Float32Array(count * 3)
  for (let i = 0; i < count; i += 1) {
    const { r, g, b } = new Color(color).multiplyScalar(
      SIDES[Math.floor((i / count) * SIDES.length)],
    )
    colors.set([r, g, b], i * 3)
  }
  return shape.setAttribute("color", new BufferAttribute(colors, 3))
}

/** The mark in dark paint, on nothing. */
const painted = (mark: string) => {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = PIXELS
  const context = canvas.getContext("2d")
  if (context && typeof Path2D !== "undefined") {
    context.scale(PIXELS / 24, PIXELS / 24)
    Object.assign(context, {
      ...{ lineWidth: 3.8, lineCap: "round", lineJoin: "round" },
      strokeStyle: "#2a1512",
    })
    context.translate(2, 2)
    context.scale(20 / 24, 20 / 24)
    context.stroke(new Path2D(mark))
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

/** What stands there of this kind, and what is painted on it. */
const boxesOf = (kind: ClueKind, value: number, x: number): readonly Box[] => {
  if (kind === "colours") {
    const color = HUES[COLOURS[value]]
    return [{ at: [x, 0.3, 0], size: [0.6, 0.6, 0.6], color }]
  }
  if (kind === "piles")
    return Array.from({ length: value }, (_, i) => ({
      // Not quite straight, so that one can count them
      at: [x + (i % 2 ? 0.04 : -0.04), 0.19 + i * 0.4, 0] as const,
      ...{ size: [0.52, 0.36, 0.5] as const, color: CRATES[i % 2] },
    }))
  return [
    { at: [x, 0.35, -0.05], size: [0.1, 0.7, 0.08], color: POST },
    { at: [x, PLANK_AT, 0], size: [0.72, PLANK, 0.08], color: WOOD },
  ]
}
const markOf = (kind: ClueKind, value: number): string | null =>
  kind === "signs"
    ? SIGN_MARKS[SIGNS[value]]
    : kind === "arrows"
      ? ARROW_MARKS[ARROWS[value]]
      : null

export const createClues = () => {
  const group = new Group()
  const look = new MeshBasicMaterial({ vertexColors: true })
  const plane = new PlaneGeometry(0.68, PAINT)
  const rows = [0, 1].map(() => {
    const row = new Group()
    // Towards who looks
    row.rotation.y = Math.PI / 4
    group.add(row)
    return row
  })
  /** What has to go once other clues stand there. */
  let old: (() => void)[] = []
  const clear = () => {
    for (const each of old) each()
    for (const row of rows) row.clear()
    old = []
  }
  let shown: string | null = null
  const build = ({ kinds, shows }: Puzzle) => {
    clear()
    rows.forEach((row, i) =>
      shows[i].forEach((value, n) => {
        const x = (n - (LONG - 1) / 2) * APART
        for (const each of boxesOf(kinds[i], value, x)) {
          const shape = boxOf(each)
          old.push(() => shape.dispose())
          row.add(new Mesh(shape, look))
        }
        const mark = markOf(kinds[i], value)
        if (mark === null) return
        const map = painted(mark)
        const paint = new MeshBasicMaterial({ map, transparent: true })
        old.push(
          () => map.dispose(),
          () => paint.dispose(),
        )
        const face = new Mesh(plane, paint)
        face.position.set(x, PLANK_AT, 0.05)
        row.add(face)
      }),
    )
  }
  return {
    group,
    /** Who flies never sees any of it. */
    show(state: SpotterState, isPilot: boolean) {
      const { lock } = state.hunt
      group.visible = lock !== null && !isPilot
      if (!lock || isPilot) return
      // Over the network it is another one in each answer, also if nothing of it is.
      const next = JSON.stringify(lock.puzzle)
      if (next !== shown) build(lock.puzzle)
      shown = next
      rows.forEach((row, i) => {
        const { x, y } = boardAt(state, i)
        row.position.set(x / TILE, 0, y / TILE)
        row.updateMatrixWorld(true)
      })
    },
    dispose() {
      clear()
      look.dispose()
      plane.dispose()
    },
  }
}
