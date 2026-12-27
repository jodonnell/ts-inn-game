import type { House, Opening, Side } from "@/src/outside/town/sim/map/kinds"
import { wallsOf } from "@/src/outside/town/sim/map/town"
import { mess, PAINT, pick, TURNS, type Tools } from "./building"
import { HOUSE_LOOKS, WINDOW_LIGHTS, type HouseLook } from "./looks"
import type { Vec } from "./mason"
import { CUT } from "./material"
import { mixed } from "@/src/shared/render/shapes"

/*
 * Builds a house. Up to `CUT` it always stands. What is above that is in two parts, which go
 * away on their own: the near walls, south and east, with the roof and all floors above, and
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
  const { x, y: z, width, depth, id, isShut, isRoof, openings } = house
  const look: HouseLook = HOUSE_LOOKS[id]
  const { near, far } = partsOf(number)
  const [ground] = look.floors
  const top = look.floors.reduce((sum, each) => sum + each, 0)
  const seed = number * 97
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

  if (isShut) {
    wallBox(
      [x + width / 2, z + depth / 2],
      [width, depth],
      [0, top],
      [look.wall, look.wall],
      near,
    )
    // Seen from above, once it is cut open: rooms that nobody is let into, with dust sheets
    const [cx, cz] = [x + width / 2, z + depth / 2]
    m.with({ layer: "planks", glow: 0.22 }, () =>
      m.lying([cx, CUT + 0.004, cz], [width - 0.5, depth - 0.5], 0x4a3c44),
    )
    const rooms = Math.round(width / 4)
    for (let i = 1; i < rooms; i += 1)
      m.box(
        [x + (i * width) / rooms, CUT, cz],
        [0.16, 0.12, depth - 0.5],
        look.wall,
      )
    m.box([cx, CUT, cz - 0.4], [width - 0.5, 0.12, 0.16], look.wall)
    for (let i = 0; i < rooms * 4; i += 1) {
      const [rx, rz] = [
        ((i % (rooms * 2)) + 0.5) / (rooms * 2),
        i < rooms * 2 ? 0.24 : 0.76,
      ]
      if (mess(seed + i) < 0.3) continue
      const at: Vec = [
        x + rx * width,
        CUT,
        z + rz * depth + (mess(seed + i + 3) - 0.5) * depth * 0.16,
      ]
      const [w, h] = [
        0.5 + mess(seed + i + 5) * 0.8,
        0.16 + mess(seed + i + 7) * 0.3,
      ]
      m.box(at, [w, h, 0.8], 0x9a94a8, { soft: 0.15 })
    }
  } else {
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
    // All floors above are one solid block, which is there only from outside.
    if (top > ground)
      m.with({ house: near, layer: look.layer }, () =>
        m.box(
          [x + width / 2, ground, z + depth / 2],
          [width, top - ground, depth],
          look.wall,
          { soft: 0 },
        ),
      )
  }

  // What it stands on, and a line between its floors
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
  let level = 0
  for (const floor of look.floors.slice(0, -1)) {
    level += floor
    ring(level - 0.09, 0.16, 0.1, look.trim, near)
  }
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
  /** Beside a window, on those of its sides where there is room for one. */
  const shutters = (
    wide: number,
    high: number,
    sides: readonly number[] = [-1, 1],
  ) => {
    const { shutters } = look
    if (shutters === undefined) return
    m.with({ house: near, layer: "planks" }, () => {
      for (const side of sides)
        m.box(
          [side * (wide / 2 + 0.27), 0, 0.04],
          [0.42, high, 0.06],
          shutters,
          { soft: 0.02 },
        )
    })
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
      if (isShut) {
        const leaf = (from: number, to: number, part?: number) =>
          m.with({ house: part, layer: "planks", gloss: 0.5 }, () =>
            m.box([0, from, 0.02], [wide - 0.1, to - from, 0.08], look.door, {
              soft: 0.02,
            }),
          )
        leaf(0.07, CUT)
        leaf(CUT, DOOR, near)
        m.with({ gloss: 1 }, () =>
          m.ball(
            [wide * 0.32, 0.98, 0.1],
            [0.05, 0.05, 0.05],
            PAINT.brass,
            6,
            4,
          ),
        )
        return
      }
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
  const isLitInside = Boolean(look.lamps?.length)
  house.openings.forEach((opening, i) => {
    const { side, at, wide, is } = opening
    if (is === "door") return doorway(opening)
    const isShop = wide > 2.2
    const sill = isShop ? 0.45 : 0.8
    const high = 2.05 - sill
    const isLit = isShut ? mess(seed + i) < look.lit : isLitInside
    const color = isLit ? (look.glass ?? pick(WINDOW_LIGHTS, seed + i)) : null
    facing(side, at + wide / 2, sill, () => {
      pane(wide, high, color, sill)
      if (!isShop)
        shutters(
          wide,
          high,
          [-1, 1].filter((by) =>
            openings.every((other) => {
              if (other === opening || other.side !== side) return true
              const gap =
                by < 0 ? at - other.at - other.wide : other.at - at - wide
              return gap < 0 || gap > (by < 0 ? 0.55 : 1.05)
            }),
          ),
        )
      if (isShut && color !== null) shine([0, 0.6, 0.35], color, 0.5, 4)
      else if (color !== null)
        // It is seen in puddles. Its light itself comes from inside.
        shine([0, 0.9, 0.1], color, 0.25, 1.6)
      const { awning } = look
      if (!isShop || !awning) return
      // A cloth on an iron frame, in stripes
      m.with({ house: near }, () => {
        const many = Math.round(wide / 0.4)
        for (let by = 0; by < many; by += 1) {
          const [from, to] = [by, by + 1].map(
            (each) => (each / many - 0.5) * (wide + 0.5),
          ) as [number, number]
          const own = awning[by % 2]
          m.patch(
            [
              [from, 1.62, 1],
              [to, 1.62, 1],
              [to, 2.05, 0.03],
              [from, 2.05, 0.03],
            ],
            own,
          )
          m.patch(
            [
              [from, 1.44, 1.01],
              [to, 1.44, 1.01],
              [to, 1.63, 1],
              [from, 1.63, 1],
            ],
            own,
          )
        }
      })
    })
  })

  // Windows upstairs, over the whole of both sides
  let up = ground
  look.floors.slice(1).forEach((floor, level) => {
    for (const side of ["south", "east"] as const) {
      const long = side === "south" ? width : depth
      const many = Math.max(1, Math.round(long / 2.5))
      for (let i = 0; i < many; i += 1) {
        const own = seed + level * 31 + i * 7 + (side === "east" ? 500 : 0)
        const isLit = mess(own) < look.lit
        const high = Math.min(1.2, floor * 0.58)
        const color = isLit
          ? id === "hotel"
            ? 0xffd98c
            : pick(WINDOW_LIGHTS, own + 3)
          : null
        facing(side, ((i + 0.5) / many) * long, up + 0.42, () => {
          pane(0.95, high, color, up + 0.42)
          shutters(0.95, high)
          if (id === "hotel")
            // In every window the same lamp
            m.with({ house: near }, () => {
              m.lathe(
                [0, 0.12, 0.03],
                [
                  [0.02, 0],
                  [0.02, 0.3],
                  [0.17, 0.32],
                  [0.1, 0.56],
                ],
                0x8c4a30,
                8,
              )
            })
          else if (color !== null && mess(own + 9) > 0.72)
            // Somebody's plant, or somebody's cat
            m.with({ house: near }, () =>
              m.ball([0.2, 0.16, 0.04], [0.16, 0.2, 0.03], 0x2c2436, 7, 5),
            )
          else if (mess(own + 5) > 0.7)
            m.with({ house: near }, () => {
              m.box([0, -0.02, 0.16], [0.9, 0.16, 0.2], 0x9a5a3c)
              for (let by = 0; by < 5; by += 1)
                m.ball(
                  [-0.36 + by * 0.18, 0.2, 0.17],
                  [0.1, 0.1, 0.09],
                  pick(
                    [PAINT.leaf, PAINT.pink, PAINT.red, PAINT.leaf],
                    own + by,
                  ),
                  6,
                  4,
                )
            })
        })
      }
    }
    up += floor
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
  { x, y: z, width, depth, isRoof }: House,
  { roof, roofColor, rises, wall, layer, trim, isRoofBare }: HouseLook,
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
      const soft = isRoof || isRoofBare ? 0.092 : 0.04
      const rim = (cx: number, cz: number, w: number, d: number) =>
        m.with({ layer }, () =>
          m.box([cx, top - 0.1, cz], [w, rises + 0.1, d], wall, {
            top: trim,
            soft,
          }),
        )
      rim(mx, z + depth - 0.12, width, 0.28)
      rim(mx, z + 0.12, width, 0.28)
      rim(x + width - 0.12, mz, 0.28, depth)
      rim(x + 0.12, mz, 0.28, depth)
      if (isRoof || isRoofBare) return
      // What stands on flat roofs
      m.box([mx - width * 0.22, top, mz - 0.6], [1.5, 0.9, 1.2], 0x8a90a0, {
        soft: 0.05,
      })
      m.with({ gloss: 0.6 }, () => {
        m.lathe(
          [mx + width * 0.24, top, mz - depth * 0.18],
          [
            [0.65, 0],
            [0.65, 1.2],
            [0.5, 1.45],
            [0, 1.6],
          ],
          0x9a6a48,
          12,
        )
      })
      m.rod(
        [
          [mx + 0.6, top, mz + 0.8],
          [mx + 0.6, top + 1.7, mz + 0.8],
        ],
        0.025,
        PAINT.iron,
        4,
      )
      for (const up of [1.1, 1.35, 1.6])
        m.rod(
          [
            [mx + 0.2, top + up, mz + 0.8],
            [mx + 1, top + up, mz + 0.8],
          ],
          0.018,
          PAINT.iron,
          4,
        )
      return
    }
    // Four slopes, up to a ridge, or to a flat top
    const flat = roof === "mansard"
    const inset = flat ? 1.1 : Math.min(width, depth) / 2 + over - 0.05
    const [a, b, c, d]: readonly Vec[] = [
      [l + inset, high, f - inset],
      [r - inset, high, f - inset],
      [r - inset, high, n + inset],
      [l + inset, high, n + inset],
    ]
    m.patch([[l, eave, f], [r, eave, f], b, a], roofColor)
    m.patch([[r, eave, f], [r, eave, n], c, b], roofColor)
    m.patch([[r, eave, n], [l, eave, n], d, c], roofColor)
    m.patch([[l, eave, n], [l, eave, f], a, d], roofColor)
    m.box([mx, eave - 0.07, f], [r - l, 0.12, 0.12], trim)
    m.box([r, eave - 0.07, mz], [0.12, 0.12, f - n], trim)
    if (!flat) {
      m.box(
        [mx, high - 0.09, mz],
        [
          Math.max(0.26, r - l - 2 * inset + 0.2),
          0.16,
          Math.max(0.26, f - n - 2 * inset + 0.2),
        ],
        ridge,
        { soft: 0.05 },
      )
      return
    }
    m.with({ layer: "slabs" }, () =>
      m.patch([a, b, c, d], mixed(roofColor, 0xffffff, 0.12)),
    )
    m.box(
      [mx, high - 0.05, f - inset],
      [r - l - 2 * inset + 0.2, 0.14, 0.16],
      trim,
    )
    m.box(
      [r - inset, high - 0.05, mz],
      [0.16, 0.14, f - n - 2 * inset + 0.2],
      trim,
    )
    // Dormers with small windows
    const many = Math.floor(width / 3.2)
    for (let i = 0; i < many; i += 1) {
      const cx = x + ((i + 0.5) / many) * width
      m.with({ layer: "plain" }, () => {
        m.box([cx, top + 0.25, f - 0.72], [1, rises * 0.62, 0.8], trim, {
          soft: 0.04,
        })
        m.with({ glow: 1 }, () =>
          m.patch(
            [
              [cx - 0.3, top + 0.45, f - 0.31],
              [cx + 0.3, top + 0.45, f - 0.31],
              [cx + 0.3, top + 0.2 + rises * 0.52, f - 0.31],
              [cx - 0.3, top + 0.2 + rises * 0.52, f - 0.31],
            ],
            0xffd08a,
          ),
        )
      })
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
