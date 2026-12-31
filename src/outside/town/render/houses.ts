import type { House, Opening, Side } from "@/src/outside/town/sim/map/kinds"
import { wallsOf } from "@/src/outside/town/sim/map/town"
import { PAINT, TURNS, type Tools } from "./building"
import { HOUSE_LOOKS, type HouseLook } from "./looks"
import { CUT } from "./material"
import { mixed } from "@/src/shared/render/shapes"

/*
 * Builds a house. Up to `CUT` it always stands. What is above that is in two parts, which go
 * away on their own: the near walls, south and east, with the roof, and
 * the far walls, which have wallpaper on their insides.
 */

/** Which parts of houses a house has, by its number. */
export const partsOf = (number: number) => ({
  near: number * 2 + 1,
  far: number * 2 + 2,
})

const DOOR = 2.15
/** How thick walls look, from the edge of the house inwards. */
const THICK = 0.26
const FLOOR_OF_INNER = 1.3

export const buildHouse = (tools: Tools, house: House, number: number) => {
  const { m, shine } = tools
  const { x, y: z, width, depth, id, isRoof, openings } = house
  const look: HouseLook = HOUSE_LOOKS[id]
  const { near, far } = partsOf(number)
  const [ground] = look.floors
  const top = look.floors.reduce((sum, each) => sum + each, 0)
  const lower = look.inside ?? [look.wall, look.wall]

  /** Something that goes on from the low part to the high one. */
  const wallBox = (
    [cx, cz]: readonly [number, number],
    [w, d]: readonly [number, number],
    [from, to]: readonly [number, number],
    colors: readonly [low: number, high: number],
    part: number,
    layer = look.layer,
  ) => {
    m.with({ layer }, () => {
      if (from < CUT)
        m.box([cx, from, cz], [w, Math.min(to, CUT) - from, d], colors[0], {
          ...{ soft: 0, top: 0x4a4048 },
        })
      if (to > CUT)
        m.with({ house: part }, () =>
          m.box(
            [cx, Math.max(from, CUT), cz],
            [w, to - Math.max(from, CUT), d],
            ...([colors[1], { soft: 0 }] as const),
          ),
        )
    })
  }

  for (const { side, glass, ...wall } of wallsOf(house)) {
    const isFar = side === "north" || side === "west"
    const colors: readonly [number, number] =
      side === null || isFar ? lower : [look.wall, look.wall]
    const layer =
      side === null || isFar ? (look.insideLayer ?? "plaster") : look.layer
    const [wide, deep] = [wall.width, wall.depth]
    let [w, d] = [wide, deep]
    let [cx, cz] = [wall.x + wide / 2, wall.y + deep / 2]
    if (side === "north") [d, cz] = [THICK, wall.y + THICK / 2]
    if (side === "south") [d, cz] = [THICK, wall.y + deep - THICK / 2]
    if (side === "west") [w, cx] = [THICK, wall.x + THICK / 2]
    if (side === "east") [w, cx] = [THICK, wall.x + wide - THICK / 2]
    if (side === null) {
      m.with({ layer }, () => {
        m.box([cx, 0, cz], [w, FLOOR_OF_INNER, d], lower[1], { soft: 0.02 })
        m.box([cx, 0, cz], [w + 0.06, 0.5, d + 0.06], lower[0], { soft: 0 })
      })
      continue
    }
    const part = isFar ? far : near
    if (glass) {
      const sill = Math.max(wide, deep) > 2.2 ? 0.45 : 0.8
      wallBox([cx, cz], [w, d], [0, sill], colors, part, layer)
      wallBox([cx, cz], [w, d], [2.05, ground], colors, part, layer)
      continue
    }
    wallBox([cx, cz], [w, d], [0, ground], colors, part, layer)
    if (isFar)
      m.with({ layer: "planks" }, () =>
        m.box(
          [
            cx + (side === "west" ? 0.02 : 0),
            0,
            cz + (side === "north" ? 0.02 : 0),
          ],
          [w + 0.02, 0.62, d + 0.02],
          lower[0],
          { soft: 0.015 },
        ),
      )
  }
  // Over the doors
  for (const { side, at, wide, is } of house.openings) {
    if (is === "window") continue
    const across = side === "north" || side === "south"
    const mid: readonly [number, number] = across
      ? [
          x + at + wide / 2,
          side === "north" ? z + THICK / 2 : z + depth - THICK / 2,
        ]
      : [
          side === "west" ? x + THICK / 2 : x + width - THICK / 2,
          z + at + wide / 2,
        ]
    const isFar = side === "north" || side === "west"
    wallBox(
      mid,
      across ? [wide, THICK] : [THICK, wide],
      [DOOR, ground],
      isFar ? lower : [look.wall, look.wall],
      isFar ? far : near,
      isFar ? (look.insideLayer ?? "plaster") : look.layer,
    )
  }

  // What it stands on, and a line along its top
  const ring = (
    y: number,
    height: number,
    out: number,
    color: number,
    house?: number,
  ) =>
    m.with({ house, layer: "slabs" }, () => {
      const strip = (side: Side, from: number, to: number) => {
        if (side === "south")
          m.box(
            [x + (from + to) / 2, y, z + depth + out / 2],
            [to - from, height, out],
            color,
            { soft: 0.02 },
          )
        else
          m.box(
            [x + width + out / 2, y, z + (from + to) / 2],
            [out, height, to - from],
            color,
            { soft: 0.02 },
          )
      }
      for (const side of ["south", "east"] as const) {
        const long = side === "south" ? width : depth
        const doors = y < DOOR ? doorsIn(openings, side) : []
        let from = 0
        for (const { at, wide } of doors) {
          if (at > from) strip(side, from, at)
          from = at + wide
        }
        if (from < long) strip(side, from, long)
      }
    })
  if (!isRoof) ring(0, 0.4, 0.07, look.base)
  ring(top - 0.16, 0.22, 0.16, look.trim, near)

  // Doors and windows, as seen from outside
  const facing = (side: Side, at: number, y: number, make: () => void) => {
    const place =
      side === "south"
        ? { x: x + at, z: z + depth }
        : side === "east"
          ? { x: x + width, z: z + depth - (depth - at) }
          : side === "north"
            ? { x: x + at, z }
            : { x, z: z + at }
    m.at({ ...place, y, turn: TURNS[side] }, make)
  }
  const pane = (
    wide: number,
    high: number,
    color: number | null,
    y0: number,
  ) => {
    // Its frame, and what is behind the glass
    const glass = (from: number, to: number, part: number | undefined) => {
      if (to <= from) return
      m.with(
        color === null
          ? { house: part, gloss: 0.9 }
          : { house: part, glow: 0.7 },
        () =>
          m.patch(
            [
              [-wide / 2, from, 0.015],
              [wide / 2, from, 0.015],
              [wide / 2, to, 0.015],
              [-wide / 2, to, 0.015],
            ],
            color ?? 0x2c3654,
          ),
      )
    }
    glass(0, Math.min(high, CUT - y0), undefined)
    glass(Math.max(0, CUT - y0), high, near)
    const bar = (cx: number, y: number, w: number, h: number, out = 0.07) =>
      m.with({ house: y0 + y + h / 2 > CUT ? near : undefined }, () =>
        m.box([cx, y, out / 2], [w, h, out], look.trim, { soft: 0.015 }),
      )
    const posts =
      wide > 2.2
        ? [-wide / 2, -wide / 6, wide / 6, wide / 2]
        : [-wide / 2, 0, wide / 2]
    for (const cx of posts) {
      const w = Math.abs(cx) === wide / 2 ? 0.1 : 0.05
      const low = CUT - y0
      if (low > 0.05) bar(cx, 0, w, Math.min(low, high))
      if (high > low) bar(cx, Math.max(0, low), w, high - Math.max(0, low))
    }
    bar(0, high * 0.68, wide, 0.05)
    bar(0, high, wide + 0.24, 0.1, 0.12)
    bar(0, -0.09, wide + 0.24, 0.1, 0.16)
  }
  const doorway = (opening: Opening) => {
    const { side, at, wide } = opening
    facing(side, at + wide / 2, 0, () => {
      const post = (cx: number) => {
        m.box([cx, 0, 0.02], [0.14, CUT, 0.18], look.trim, { soft: 0.02 })
        m.with({ house: near }, () =>
          m.box([cx, CUT, 0.02], [0.14, DOOR - CUT, 0.18], look.trim, {
            soft: 0.02,
          }),
        )
      }
      if (side === "south" || side === "east") {
        post(-wide / 2)
        post(wide / 2)
        m.with({ house: near }, () =>
          m.box([0, DOOR, 0.03], [wide + 0.3, 0.16, 0.22], look.trim, {
            soft: 0.03,
          }),
        )
      }
      m.with({ layer: "slabs" }, () =>
        m.box([0, 0, 0.24], [wide + 0.3, 0.07, 0.56], 0xb5aeb4, { soft: 0.03 }),
      )
      // Its leaf stands open, back against the wall inside, or outside where that is hidden.
      const isBack = side === "north" || side === "west"
      m.at(
        { x: -wide / 2, z: isBack ? 0.05 : -0.1, turn: isBack ? 0.55 : 1.12 },
        () => {
          m.with({ layer: "planks", gloss: 0.5 }, () => {
            m.box([0.44, 0.04, 0], [0.86, CUT - 0.04, 0.07], look.door, {
              soft: 0.02,
            })
            m.with({ house: isBack ? far : near }, () =>
              m.box(
                [0.44, CUT, 0],
                [0.86, DOOR - CUT - 0.08, 0.07],
                look.door,
                { soft: 0.02 },
              ),
            )
          })
        },
      )
    })
  }
  house.openings.forEach((opening) => {
    const { side, at, wide, is } = opening
    if (is === "door") return doorway(opening)
    const isShop = wide > 2.2
    const sill = isShop ? 0.45 : 0.8
    const high = 2.05 - sill
    const color = look.glass ?? null
    facing(side, at + wide / 2, sill, () => {
      pane(wide, high, color, sill)
      if (color !== null)
        // It is seen in puddles. Its light itself comes from inside.
        shine([0, 0.9, 0.1], color, 0.25, 1.6)
    })
  })

  roofOver(tools, house, look, top, near)
  for (const { at, color, power, reach = 7.5, channel } of look.lamps ?? []) {
    shine([x + at[0], 1.9, z + at[1]], color, power, reach, {
      ...{ channel, isUnseen: true },
    })
    // Its shade hangs from the ceiling, and goes with it.
    m.with({ house: near }, () => {
      m.rod(
        [
          [x + at[0], ground, z + at[1]],
          [x + at[0], 2.2, z + at[1]],
        ],
        0.015,
        PAINT.dark,
        4,
      )
    })
  }
}

const doorsIn = (openings: readonly Opening[], side: Side) =>
  openings
    .filter((each) => each.side === side && each.is === "door")
    .sort((one, other) => one.at - other.at)

const roofOver = (
  { m }: Tools,
  { x, y: z, width, depth }: House,
  { roof, roofColor, rises, wall, layer, trim }: HouseLook,
  top: number,
  part: number,
) => {
  const over = 0.38
  const [l, r, n, f] = [x - over, x + width + over, z - over, z + depth + over]
  const [mx, mz] = [x + width / 2, z + depth / 2]
  const high = top + rises
  const eave = top - 0.02
  m.with({ house: part, layer: "roof", gloss: 0.5 }, () => {
    const ridge = mixed(roofColor, 0x1c1830, 0.25)
    if (roof === "east") {
      m.patch(
        [
          [l, eave, f],
          [r, eave, f],
          [r, high, mz],
          [l, high, mz],
        ],
        roofColor,
      )
      m.patch(
        [
          [r, eave, n],
          [l, eave, n],
          [l, high, mz],
          [r, high, mz],
        ],
        roofColor,
      )
      m.box([mx, high - 0.09, mz], [r - l, 0.16, 0.26], ridge, { soft: 0.05 })
      m.with({ layer }, () => {
        const e = r - over
        m.flap([e, top, z + depth], [e, top, z], [e, high - 0.05, mz], wall)
      })
      m.box([mx, eave - 0.07, f], [r - l, 0.12, 0.12], trim)
      return
    }
    if (roof === "south") {
      m.patch(
        [
          [r, eave, f],
          [r, eave, n],
          [mx, high, n],
          [mx, high, f],
        ],
        roofColor,
      )
      m.patch(
        [
          [l, eave, n],
          [l, eave, f],
          [mx, high, f],
          [mx, high, n],
        ],
        roofColor,
      )
      m.box([mx, high - 0.09, mz], [0.26, 0.16, f - n], ridge, { soft: 0.05 })
      m.with({ layer }, () => {
        const e = f - over
        m.flap([x, top, e], [x + width, top, e], [mx, high - 0.05, e], wall)
      })
      m.box([r, eave - 0.07, mz], [0.12, 0.12, f - n], trim)
      return
    }
    if (roof === "flat") {
      m.with({ layer: "gravel" }, () =>
        m.lying([mx, top + 0.01, mz], [width, depth], roofColor),
      )
      // Wide enough where it faces away for one to see all of it, and not only some pixels
      const rim = (cx: number, cz: number, w: number, d: number) =>
        m.with({ layer }, () =>
          m.box([cx, top - 0.1, cz], [w, rises + 0.1, d], wall, {
            top: trim,
            soft: 0.092,
          }),
        )
      rim(mx, z + depth - 0.12, width, 0.28)
      rim(mx, z + 0.12, width, 0.28)
      rim(x + width - 0.12, mz, 0.28, depth)
      rim(x + 0.12, mz, 0.28, depth)
    }
  })
  if (roof === "flat") return
  // A chimney or two
  m.with({ house: part, layer: "brick" }, () => {
    for (const [i, at] of [0.24, 0.8].slice(0, width > 9 ? 2 : 1).entries()) {
      const [cx, cz] = [x + width * at, mz - depth * 0.16]
      m.box(
        [cx, top + 0.3, cz],
        [0.75, rises + 0.45 + i * 0.2, 0.6],
        0xa8604a,
        { soft: 0.02 },
      )
      m.box([cx, high + 0.7 + i * 0.2, cz], [0.9, 0.12, 0.75], trim)
      m.post([cx - 0.16, high + 0.8 + i * 0.2, cz], 0.1, 0.3, 0xb5663c)
      m.post([cx + 0.18, high + 0.8 + i * 0.2, cz], 0.1, 0.24, 0xb5663c)
    }
  })
}
