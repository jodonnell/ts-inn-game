import type { HouseId, ThingKind } from "@/src/outside/town/sim/map/kinds"
import { mixed } from "@/src/shared/render/shapes"
import { COLORFUL, mess, PAINT, pick, WARM, type Tools } from "./building"
import type { Vec } from "./mason"
import { pan } from "./pans"
import {
  bottle,
  chair,
  crate,
  suitcase,
  table,
  type Make,
} from "./streetThings"

/* What stands in the houses: see streetThings.ts. */

const P = PAINT

/** What lies in shelves, by whose they are: something small that stands at `at`. */
const goods = (tools: Tools, at: Vec, seed: number, house?: HouseId) => {
  const { m } = tools
  const [x, y, z] = at
  switch (house) {
    case "bakery": {
      const color = pick([0xc98a42, 0xd9a35a, 0xa8682e, 0xe2b56a], seed)
      if (seed % 3 < 1)
        m.ball([x, y + 0.08, z], [0.13, 0.09, 0.12], color, 7, 5)
      else m.ball([x, y + 0.07, z], [0.08, 0.07, 0.2], color, 7, 5)
      return
    }
    case "chemist":
      if (mess(seed) > 0.45)
        return bottle(
          tools,
          at,
          pick([0x3f8a5c, 0x8a4a2c, 0x3f6fa0, 0xc9b04a, 0xa84a78], seed),
          0.9,
        )
      return m.box(
        [x, y, z],
        [0.17, 0.12 + mess(seed + 1) * 0.12, 0.13],
        pick([P.white, 0xbfe0cc, 0xe8b8b0], seed),
        { soft: 0 },
      )
    case "workshop":
      return mess(seed) > 0.25 ? pan(tools, at, seed) : undefined
    case "hardware":
      if (mess(seed) > 0.6) {
        m.lathe(
          at,
          [
            [0.1, 0],
            [0.1, 0.2],
            [0, 0.21],
          ],
          pick([P.red, P.blue, P.green, P.steel, P.yellow], seed),
          9,
        )
        return
      }
      return m.box(
        [x, y, z],
        [0.2, 0.1 + mess(seed + 2) * 0.12, 0.18],
        pick([0xb5834a, 0x8a6238, P.steel, 0x9c4a34], seed),
        { soft: 0.01 },
      )
    case "petrol":
      return m.box([x, y, z], [0.16, 0.24, 0.1], pick(COLORFUL, seed), {
        soft: 0.01,
      })
    case "station":
    case "cinema":
      return suitcase(
        tools,
        at,
        pick([...COLORFUL, 0x9a5a34, 0x5a4438], seed),
        { size: 0.6, turn: (mess(seed) - 0.5) * 0.3 },
      )
    case "wash":
      return m.box(
        [x, y, z],
        [0.26, 0.18, 0.26],
        pick([P.white, 0xa9cbe0, 0xf0c8b0], seed),
        { soft: 0.06 },
      )
    default:
      return m.box(
        [x, y, z],
        [0.07 + mess(seed) * 0.06, 0.24, 0.2],
        pick([0x8a3a34, 0x3f6656, 0x4a5a86, 0xb08a4a], seed),
        { soft: 0 },
      )
  }
}

const shelf: Make = (tools, w, d, seed, house) => {
  const { m } = tools
  const isIsland = d > 1 && w > 1
  const color =
    house === "chemist" ? 0xdfe6d2 : house === "petrol" ? 0xb9c0cc : 0x94643a
  const high = isIsland ? 1.05 : 1.62
  m.with({ layer: "planks" }, () => {
    if (!isIsland)
      m.box(
        [0, 0, -d / 2 + 0.03],
        [w, high, 0.05],
        mixed(color, 0x201820, 0.35),
        { soft: 0 },
      )
    for (const x of [-w / 2 + 0.03, w / 2 - 0.03])
      m.box([x, 0, 0], [0.06, high, d], color, { soft: 0.01 })
  })
  const boards = isIsland ? [0.14, 0.58, 1] : [0.12, 0.6, 1.08]
  for (const [level, y] of boards.entries()) {
    m.with({ layer: "planks" }, () =>
      m.box([0, y - 0.05, 0], [w, 0.05, d - 0.04], color, { soft: 0 }),
    )
    const step =
      house === "station" || house === "cinema"
        ? 0.52
        : house === "school"
          ? 0.13
          : 0.24
    for (let x = -w / 2 + 0.2; x < w / 2 - 0.1; x += step) {
      const own = seed + level * 17 + x * 31
      // Somebody has been here before.
      if (mess(own) < 0.24) continue
      goods(tools, [x, y, d * 0.1 + (isIsland ? d * 0.2 : 0)], own, house)
      if (isIsland) goods(tools, [x, y, -d * 0.2], own + 4, house)
    }
  }
  m.with({ layer: "planks" }, () =>
    m.box([0, high, 0], [w + 0.04, 0.05, d + 0.02], color, { soft: 0.01 }),
  )
}

const counter: Make = (tools, w, d, seed, house) => {
  const { m } = tools
  const [body, top] =
    house === "chemist"
      ? [0x4f8a76, 0xf0ead8]
      : house === "petrol"
        ? [0xcf4a3c, 0xe6e2d4]
        : house === "cinema"
          ? [0x7a2438, P.brass]
          : house === "hotel"
            ? [0x5c3424, 0xc9a06a]
            : [0x9a6236, 0xdcb884]
  m.with({ layer: "planks" }, () =>
    m.box([0, 0, 0], [w - 0.06, 0.86, d - 0.1], body, { soft: 0.03 }),
  )
  const many = Math.max(1, Math.round(w / 0.9))
  for (let i = 0; i < many; i += 1)
    m.box(
      [((i + 0.5) / many - 0.5) * w, 0.14, d / 2 - 0.05],
      [w / many - 0.2, 0.56, 0.04],
      mixed(body, 0xffffff, 0.14),
      { soft: 0.015 },
    )
  m.with({ gloss: 0.7 }, () =>
    m.box([0, 0.86, 0], [w, 0.07, d], top, { soft: 0.02 }),
  )
  const at = (share: number): Vec => [(share - 0.5) * (w - 0.6), 0.93, 0]
  if (house === "bakery") {
    // Under glass: cakes. One is missing, and there is a coin in its place.
    for (let i = 0; i < 5; i += 1) {
      const [x, y] = at((i + 0.5) / 5)
      if (i === 3) continue
      m.lathe(
        [x, y, 0],
        [
          [0.2, 0],
          [0.22, 0.02],
          [0, 0.021],
        ],
        P.white,
        11,
      )
      if (i % 2)
        m.lathe(
          [x, y + 0.02, 0],
          [
            [0.15, 0],
            [0.15, 0.12],
            [0, 0.13],
          ],
          pick([P.pink, 0x7a4a2c, P.cream], i),
          11,
        )
      else
        for (let by = 0; by < 5; by += 1)
          m.ball(
            [x + Math.sin(by * 1.3) * 0.1, y + 0.08, Math.cos(by * 1.3) * 0.1],
            [0.07, 0.06, 0.07],
            0xc98a42,
            6,
            4,
          )
    }
  } else if (house === "hotel") {
    for (let i = 0; i < 5; i += 1)
      bottle(
        tools,
        [at((i + 0.5) / 5)[0], 0.93, mess(seed + i) * 0.2 - 0.1],
        pick([0x4f7a48, 0x8a3a34, 0xd8b04a, 0x3f6fa0], seed + i),
      )
    m.lathe(
      [0.6, 0.93, 0.15],
      [
        [0.05, 0],
        [0.01, 0.02],
        [0.01, 0.12],
        [0.09, 0.22],
      ],
      0xd8e6f0,
      8,
    )
  } else
    for (let i = 0; i < many * 2; i += 1) {
      if (mess(seed + i) < 0.4) continue
      const [x, y] = at((i + 0.5) / (many * 2))
      goods(tools, [x, y, (mess(seed + i + 3) - 0.5) * 0.3], seed + i, house)
    }
}

const laidTable: Make = (tools, w, d, seed, house) => {
  const { m, shine } = tools
  if (house === "school") {
    table(tools, w, d * 0.7, 0xc9a06a, 0.6)
    chair(
      tools,
      [-w * 0.1, 0, d * 0.62],
      2 + (mess(seed) - 0.5) * 0.6,
      pick([P.red, P.teal, P.yellow], seed),
      mess(seed + 1) > 0.8,
    )
    if (mess(seed + 2) > 0.4)
      m.lying([0.1, 0.606, 0], [0.26, 0.2], P.white, mess(seed))
    return
  }
  const isRound =
    Math.abs(w - d) < 0.3 && house !== "bakery" && house !== "chemist"
  if (!isRound) {
    table(tools, w, d, house === "bakery" ? 0xdcb884 : 0x9a6a3e)
    if (house === "bakery") {
      // Dough, that has risen for longer than it should, and a roller
      m.ball([-0.1, 0.8, 0], [0.36, 0.22, 0.32], 0xf2e2bc)
      m.rod(
        [
          [-0.5, 0.78, 0.36],
          [0.2, 0.78, 0.42],
        ],
        0.05,
        0xb5834a,
        7,
      )
      for (let i = 0; i < 6; i += 1)
        m.lying(
          [(mess(i) - 0.5) * w * 0.8, 0.724, (mess(i + 9) - 0.5) * d * 0.8],
          [0.16, 0.12],
          0xfaf4e4,
          i,
        )
    } else if (house === "chemist") {
      m.lathe(
        [-0.5, 0.72, 0],
        [
          [0.1, 0],
          [0.14, 0.16],
          [0.13, 0.16],
          [0, 0.05],
        ],
        P.white,
        9,
      )
      m.with({ glow: 0.7 }, () =>
        m.lathe(
          [0.1, 0.72, 0],
          [
            [0.16, 0],
            [0.14, 0.1],
            [0.04, 0.2],
            [0.04, 0.32],
          ],
          0x7af08a,
          9,
        ),
      )
      bottle(tools, [0.6, 0.72, 0.1], 0xa84a78, 1.2)
      shine([0.1, 1, 0.2], 0x7af08a, 0.6, 2.4)
    } else
      for (let i = 0; i < 5; i += 1)
        goods(
          tools,
          [
            (mess(seed + i) - 0.5) * (w - 0.4),
            0.72,
            (mess(seed + i + 5) - 0.5) * (d - 0.4),
          ],
          seed + i,
          house,
        )
    return
  }
  const r = Math.min(w, d) / 2
  m.post([0, 0, 0], 0.06, 0.7, P.iron)
  m.lathe(
    [0, 0, 0],
    [
      [0.3, 0],
      [0.26, 0.05],
      [0, 0.06],
    ],
    P.iron,
    9,
  )
  // The cloth hangs down all around.
  m.lathe(
    [0, 0.4, 0],
    [
      [r + 0.05, 0],
      [r * 0.96, 0.32],
      [r * 0.9, 0.35],
      [0, 0.35],
    ],
    pick([0xf6efe2, 0xf0d8c4], seed),
    16,
  )
  for (const [i, turn] of [0.3, 1.9, 2.8].entries()) {
    if (mess(seed + i) < 0.25) continue
    const a = (turn * Math.PI) / 2
    chair(
      tools,
      [Math.sin(a) * (r + 0.24), 0, Math.cos(a) * (r + 0.24)],
      turn + 2 + (mess(seed + i) - 0.5) * 0.5,
      0x7c5236,
      mess(seed + i + 7) > 0.85,
    )
    m.with({ gloss: 0.8 }, () =>
      m.lathe(
        [Math.sin(a) * r * 0.55, 0.75, Math.cos(a) * r * 0.55],
        [
          [0.08, 0],
          [0.13, 0.02],
          [0, 0.021],
        ],
        P.white,
        9,
      ),
    )
  }
  // A candle that hasn't burnt down since
  m.post([0, 0.75, 0], 0.03, 0.16, P.cream, { sides: 6 })
  m.with({ glow: 4 }, () =>
    m.ball([0, 0.96, 0], [0.026, 0.05, 0.026], 0xffb648, 6, 4),
  )
  shine([0, 1.1, 0], 0xffa850, 0.7, 2.6)
}

const bed: Make = ({ m }, w, d, seed) => {
  m.with({ layer: "planks" }, () => {
    m.box([0, 0.1, 0], [w, 0.24, d], 0x7c5236, { soft: 0.03 })
    m.box([0, 0, -d / 2 + 0.05], [w, 0.86, 0.09], 0x7c5236, { soft: 0.04 })
  })
  m.box([0, 0.32, 0.02], [w - 0.08, 0.18, d - 0.14], P.white, { soft: 0.07 })
  m.box(
    [0, 0.48, d * 0.14],
    [w - 0.02, 0.08, d * 0.62],
    pick([0xa84a48, 0x4a78a0, 0x6a8a58], seed),
    { soft: 0.04 },
  )
  for (const x of [-w * 0.22, w * 0.22])
    m.ball([x, 0.54, -d * 0.32], [w * 0.2, 0.09, 0.2], P.cream, 9, 5)
}

const sofa: Make = ({ m }, w, d, seed) => {
  const color = pick([0xb0524a, 0x4f7f78, 0xc99a4a, 0x7a5a86], seed)
  m.box([0, 0.06, 0.02], [w, 0.34, d - 0.04], color, { soft: 0.08 })
  m.box([0, 0.3, -d / 2 + 0.14], [w, 0.52, 0.26], color, { soft: 0.1 })
  for (const x of [-1, 1])
    m.box(
      [x * (w / 2 - 0.12), 0.1, 0.02],
      [0.24, 0.52, d - 0.04],
      mixed(color, 0xffffff, 0.08),
      { soft: 0.09 },
    )
  const many = Math.max(1, Math.round((w - 0.5) / 0.75))
  for (let i = 0; i < many; i += 1)
    m.box(
      [((i + 0.5) / many - 0.5) * (w - 0.5), 0.36, 0.1],
      [(w - 0.5) / many - 0.03, 0.14, d - 0.36],
      mixed(color, 0xffffff, 0.16),
      { soft: 0.06 },
    )
  m.at({ x: w * 0.2, y: 0.5, z: 0, turn: 0.3 }, () =>
    m.box([0, 0, 0], [0.32, 0.28, 0.12], P.yellow, { soft: 0.05 }),
  )
}

const wardrobe: Make = ({ m }, w, d, seed, house) => {
  const color =
    house === "school"
      ? pick([0x5f8aa0, 0x6f9a7c], seed)
      : pick([0x7c5236, 0x8a5a3c, 0x6a4a3a], seed)
  m.with({ layer: house === "school" ? "plain" : "planks", gloss: 0.3 }, () => {
    m.box([0, 0, 0], [w, 1.75, d], color, { soft: 0.03 })
    m.box([0, 1.73, 0.02], [w + 0.08, 0.09, d + 0.06], mixed(color, 0, 0.2), {
      soft: 0.02,
    })
  })
  const many = Math.max(2, Math.round(w / 0.55))
  for (let i = 0; i < many; i += 1) {
    const x = ((i + 0.5) / many - 0.5) * w
    // One door doesn't quite shut.
    if (i === seed % many)
      m.at({ x: x - w / many / 2, z: d / 2, turn: -0.35 }, () =>
        m.box(
          [w / many / 2, 0.12, 0],
          [w / many - 0.06, 1.5, 0.04],
          mixed(color, 0xffffff, 0.14),
          { soft: 0.02 },
        ),
      )
    else
      m.box(
        [x, 0.12, d / 2],
        [w / many - 0.06, 1.5, 0.04],
        mixed(color, 0xffffff, 0.12),
        { soft: 0.02 },
      )
    m.ball(
      [x + (i % 2 ? -1 : 1) * (w / many) * 0.3, 0.86, d / 2 + 0.05],
      [0.03, 0.03, 0.03],
      P.brass,
      6,
      4,
    )
  }
}

const roundDoor = (
  { m }: Tools,
  x: number,
  y: number,
  z: number,
  r: number,
  color: number,
  inside: number,
) => {
  // A round window that looks south
  const at = (i: number, by: number, out: number): Vec => {
    const a = (i / 14) * 2 * Math.PI
    return [x + Math.sin(a) * by, y - Math.cos(a) * by, z + out]
  }
  for (let i = 0; i < 14; i += 1) {
    m.patch(
      [
        at(i, r, 0.03),
        at(i + 1, r, 0.03),
        at(i + 1, r * 0.76, 0.05),
        at(i, r * 0.76, 0.05),
      ],
      color,
    )
    m.with({ gloss: 1 }, () =>
      m.patch(
        [
          at(i, r * 0.76, 0.03),
          at(i + 1, r * 0.76, 0.03),
          at(i + 1, 0, 0.04),
          at(i, 0, 0.04),
        ],
        i % 5 < 3 ? inside : mixed(inside, 0xffffff, 0.3),
      ),
    )
  }
}
const washers =
  (isDryer: boolean): Make =>
  (tools, w, d, seed) => {
    const { m } = tools
    const many = Math.max(1, Math.round(w / 0.92))
    for (let i = 0; i < many; i += 1) {
      const x = ((i + 0.5) / many - 0.5) * w
      const each = w / many - 0.04
      const color = isDryer ? 0xe0b04c : 0xf0f2ee
      m.with({ gloss: 0.7 }, () =>
        m.box([x, 0, 0], [each, isDryer ? 1.5 : 0.95, d - 0.1], color, {
          soft: 0.05,
        }),
      )
      const inside = pick([0x3f6fa0, 0xa84a48, 0x8fb0c0, 0xc99a4a], seed + i)
      roundDoor(tools, x, 0.46, d / 2 - 0.05, 0.28, P.steel, inside)
      if (isDryer) roundDoor(tools, x, 1.1, d / 2 - 0.05, 0.28, P.steel, inside)
      // One is still washing.
      m.with(
        { glow: i === 2 ? 2.4 : 0.3, channel: i === 2 ? "neon" : "steady" },
        () =>
          m.box(
            [x + each * 0.3, 0.8, d / 2 - 0.04],
            [0.09, 0.06, 0.03],
            i === 2 ? 0x54ff8a : 0xff5a4a,
            { soft: 0 },
          ),
      )
      if (i === 4 && !isDryer)
        m.ball([x, 0.12, d / 2 + 0.2], [0.34, 0.1, 0.2], P.white, 8, 5)
    }
  }

const oven: Make = (tools, w, d, _seed, house) => {
  const { m, shine } = tools
  if (house === "station") {
    // An iron stove
    m.lathe(
      [0, 0, 0],
      [
        [0.3, 0.1],
        [0.4, 0.3],
        [0.4, 0.85],
        [0.28, 1],
        [0.1, 1.02],
        [0.1, 2.4],
      ],
      P.iron,
      12,
    )
    m.with({ glow: 2 }, () =>
      m.box([0, 0.36, 0.38], [0.3, 0.2, 0.05], 0xff7a2c, { soft: 0 }),
    )
  } else {
    m.with({ layer: "brick" }, () =>
      m.box([0, 0, 0], [w, 1.5, d], house === "hotel" ? 0xd8d0c4 : 0xb5664a, {
        soft: 0.05,
      }),
    )
    m.box([0, 1.5, 0], [w + 0.08, 0.1, d + 0.06], 0xd8c4a8, { soft: 0.03 })
    m.with({ glow: 2.2 }, () =>
      m.box([0, 0.55, d / 2], [w * 0.5, 0.4, 0.04], 0xff7a2c, { soft: 0 }),
    )
    m.box([0, 0.96, d / 2 + 0.02], [w * 0.6, 0.09, 0.08], P.iron)
    m.box([0, 0.46, d / 2 + 0.1], [w * 0.6, 0.06, 0.26], P.iron)
    if (house === "bakery")
      for (let i = 0; i < 3; i += 1)
        m.ball(
          [-0.36 + i * 0.36, 0.58, d / 2 + 0.1],
          [0.14, 0.08, 0.1],
          0x4a3226,
          7,
          5,
        )
  }
  shine([0, 0.8, d / 2 + 0.4], 0xff7a2c, 1.2, 3.6)
}

const steps: Make = ({ m }, w, d) => {
  const many = 7
  for (let i = 0; i < many; i += 1) {
    const [z, y] = [d / 2 - ((i + 0.5) * d) / many, ((i + 1) * 1.6) / many]
    m.with({ layer: "planks" }, () =>
      m.box([0, 0, z], [w, y, d / many], 0x9a6a44, { soft: 0.02 }),
    )
    m.with({ layer: "carpet" }, () =>
      m.box([0, y - 0.01, z], [w * 0.64, 0.035, d / many], 0xb03c44, {
        soft: 0.01,
      }),
    )
  }
  for (const x of [-w / 2, w / 2]) {
    m.rod(
      [
        [x, 0.85, d / 2],
        [x, 2.35, -d / 2],
      ],
      0.05,
      P.brass,
      6,
    )
    for (let i = 0; i < 5; i += 1)
      m.post([x, (i * 1.6) / 5, d / 2 - (i * d) / 5], 0.025, 0.95, P.brass, {
        sides: 5,
      })
    m.ball([x, 1, d / 2], [0.1, 0.1, 0.1], P.brass, 8, 6)
  }
}

const vending: Make = (tools, w, d, seed, house) => {
  const { m, shine } = tools
  const isGames = house === "school" || house === "station"
  const color = isGames ? 0x4a3a78 : pick([0xc8433a, 0x3f7fb0], seed)
  m.with({ gloss: 0.7 }, () =>
    m.box([0, 0, 0], [w, 1.75, d], color, { soft: 0.07 }),
  )
  m.with({ glow: 1.7, channel: "neon" }, () =>
    m.box([-w * 0.1, 0.62, d / 2], [w * 0.62, 0.92, 0.03], 0xd4f4ff, {
      soft: 0,
    }),
  )
  for (let row = 0; row < 3; row += 1)
    for (let i = 0; i < 4; i += 1)
      if (mess(seed + row * 4 + i) > 0.2)
        m.box(
          [-w * 0.32 + i * w * 0.15, 0.66 + row * 0.3, d / 2 + 0.02],
          [0.09, 0.2, 0.05],
          pick(COLORFUL, seed + row * 5 + i),
          { soft: 0.02 },
        )
  m.box([w * 0.36, 0.9, d / 2 + 0.01], [0.12, 0.3, 0.04], P.dark)
  m.box([-w * 0.1, 0.2, d / 2 + 0.01], [w * 0.6, 0.2, 0.04], P.dark)
  shine([0, 1.1, d / 2 + 0.4], 0xbfeaff, 1.1, 3.8, { channel: "neon" })
}

const coffin: Make = ({ m }, w, d, seed) => {
  const [long, wide, turn] = w > d ? [w, d, 1] : [d, w, 0]
  const color = pick([0x7a4a2c, 0x8f5a34, 0x4a3a34], seed)
  for (const z of [-long * 0.3, long * 0.3])
    m.at({ turn }, () => m.box([0, 0, z], [wide * 0.8, 0.3, 0.12], P.pale))
  m.at({ turn, y: 0.3 }, () =>
    m.with({ layer: "planks", gloss: 0.8 }, () => {
      const outline: readonly (readonly [number, number])[] = [
        [-0.24, 0.5],
        [0.24, 0.5],
        [0.5, -0.2],
        [0.3, -0.5],
        [-0.3, -0.5],
        [-0.5, -0.2],
      ]
      const on = (
        [x, z]: readonly [number, number],
        y: number,
        by = 1,
      ): Vec => [x * wide * by, y, z * long * by]
      outline.forEach((one, i) => {
        const next = outline[(i + 1) % outline.length]
        m.patch([on(one, 0), on(next, 0), on(next, 0.38), on(one, 0.38)], color)
        m.patch(
          [
            on(one, 0.38),
            on(next, 0.38),
            on(next, 0.48, 0.82),
            on(one, 0.48, 0.82),
          ],
          mixed(color, 0xffffff, 0.1),
        )
      })
      const [a, b, c, e, f, g] = outline.map((each) => on(each, 0.48, 0.82))
      m.patch([a, b, c, g], mixed(color, 0xffffff, 0.18))
      m.patch([g, c, e, f], mixed(color, 0xffffff, 0.18))
      // A bow, as it is for show
      m.box([0, 0.48, -long * 0.02], [0.08, 0.02, long * 0.6], P.brass, {
        soft: 0,
      })
      m.box([0, 0.48, -long * 0.16], [wide * 0.5, 0.02, 0.08], P.brass, {
        soft: 0,
      })
    }),
  )
}

export const HOUSE_THINGS: Readonly<Partial<Record<ThingKind, Make>>> = {
  shelf,
  bookcase: (tools, w, d, seed) => shelf(tools, w, d, seed, "school"),
  counter,
  table: laidTable,
  bed,
  cot: bed,
  sofa,
  wardrobe,
  cupboard: (tools, w, d, seed) => wardrobe(tools, w, d, seed),
  washer: washers(false),
  dryer: washers(true),
  oven,
  stairs: steps,
  machine: vending,
  coffin,
  desk(tools, w, d, seed) {
    const { m, shine } = tools
    m.with({ layer: "planks", gloss: 0.4 }, () => {
      for (const x of [-1, 1])
        m.box([x * (w / 2 - 0.25), 0, 0], [0.46, 0.7, d - 0.1], 0x7a4e2c, {
          soft: 0.02,
        })
      m.box([0, 0.7, 0], [w, 0.07, d], 0x945f38, { soft: 0.02 })
    })
    m.lying([0.1, 0.776, 0.05], [0.4, 0.28], P.white, 0.2)
    m.lying([-0.2, 0.778, 0.12], [0.3, 0.22], P.cream, 0.9)
    m.post([-w * 0.36, 0.77, -d * 0.2], 0.03, 0.3, P.brass)
    m.with({ glow: 1.6 }, () =>
      m.lathe(
        [-w * 0.36, 1.02, -d * 0.2],
        [
          [0.16, 0],
          [0.08, 0.16],
          [0, 0.17],
        ],
        0x5fae7c,
        9,
      ),
    )
    shine([-w * 0.36, 1.1, 0], 0xffd48a, 0.9, 3)
    chair(tools, [mess(seed) * 0.4, 0, -d * 0.9], 0.4, 0x8a4a38)
  },
  till({ m }, w, d) {
    m.with({ layer: "planks" }, () =>
      m.box([0, 0, 0], [w, 0.8, d], 0x8a5a38, { soft: 0.03 }),
    )
    m.with({ gloss: 1 }, () => {
      m.box([0, 0.8, -0.04], [w * 0.8, 0.26, d * 0.7], P.brass, { soft: 0.05 })
      m.box([0, 1.06, -0.12], [w * 0.7, 0.2, d * 0.3], P.brass, { soft: 0.05 })
    })
    m.with({ glow: 0.8 }, () =>
      m.box([0, 1.1, 0.0], [w * 0.5, 0.11, 0.05], 0xfff2c8, { soft: 0 }),
    )
    for (let i = 0; i < 9; i += 1)
      m.ball(
        [
          -0.16 + (i % 3) * 0.16,
          1.02 - Math.floor(i / 3) * 0.055,
          0.12 + Math.floor(i / 3) * 0.05,
        ],
        [0.04, 0.03, 0.035],
        P.white,
        6,
        4,
      )
    // Its drawer is out.
    m.box([0, 0.72, d / 2 + 0.06], [w * 0.7, 0.09, 0.24], 0x5c3a24, {
      soft: 0.01,
    })
  },
  sack({ m }, w, d, seed) {
    for (let i = 0; i < 3; i += 1) {
      const [x, z] = [(i - 1) * w * 0.3, i === 1 ? -d * 0.12 : d * 0.1]
      m.ball([x, 0.28, z], [w * 0.24, 0.32, d * 0.36], 0xdcc8a0, 9, 6)
      m.ball([x, 0.6, z], [0.09, 0.1, 0.09], 0xc9b48a, 6, 4)
    }
    m.lying([0, 0.012, d * 0.6], [w * 0.9, 0.4], 0xf6f0e0, mess(seed))
  },
  basket(tools, w, d, seed) {
    const { m } = tools
    m.lathe(
      [0, 0, 0],
      [
        [w * 0.32, 0],
        [w * 0.44, 0.44],
        [w * 0.4, 0.44],
        [w * 0.34, 0.24],
        [0, 0.24],
      ],
      0xc99a5a,
      12,
    )
    for (let i = 0; i < 5; i += 1)
      m.ball(
        [
          (mess(seed + i) - 0.5) * w * 0.5,
          0.42,
          (mess(seed + i + 4) - 0.5) * d * 0.5,
        ],
        [0.2, 0.13, 0.18],
        pick([P.white, 0xa9cbe0, P.pink, P.yellow], seed + i),
        7,
        5,
      )
    m.lying([w * 0.6, 0.014, 0.1], [0.3, 0.16], P.red, 0.6)
  },
  pew({ m }, w, d) {
    m.with({ layer: "planks", gloss: 0.5 }, () => {
      m.box([0, 0.34, 0.04], [w, 0.08, d - 0.2], 0x7c5030, { soft: 0.02 })
      m.box([0, 0, -d / 2 + 0.1], [w, 0.86, 0.09], 0x8a5a36, { soft: 0.03 })
      for (const x of [-1, 1])
        m.box([x * (w / 2 - 0.05), 0, 0], [0.1, 0.7, d], 0x6a4428, {
          soft: 0.03,
        })
    })
  },
  seats({ m }, w, d, seed) {
    const many = Math.round(w / 0.62)
    for (let i = 0; i < many; i += 1) {
      const x = ((i + 0.5) / many - 0.5) * w
      const isUp = mess(seed + i) > 0.45
      m.box([x, 0.1, -d / 2 + 0.12], [w / many - 0.07, 0.72, 0.16], 0xa8303c, {
        soft: 0.07,
      })
      if (isUp)
        m.box([x, 0.3, -d / 2 + 0.26], [w / many - 0.1, 0.36, 0.12], 0x8a2430, {
          soft: 0.05,
        })
      else
        m.box([x, 0.3, 0.04], [w / many - 0.1, 0.13, d * 0.56], 0xb83a44, {
          soft: 0.05,
        })
      m.box([x - w / many / 2, 0, 0], [0.06, 0.52, d * 0.6], 0x3a2430, {
        soft: 0.02,
      })
    }
    m.box([w / 2, 0, 0], [0.06, 0.52, d * 0.6], 0x3a2430, { soft: 0.02 })
    // Popcorn, everywhere but in its bag
    for (let i = 0; i < 14; i += 1)
      m.ball(
        [(mess(seed + i) - 0.5) * w, 0.03, d * 0.5 + mess(seed + i + 30) * 0.4],
        [0.035, 0.03, 0.035],
        0xfbeebc,
        5,
        3,
      )
  },
  screen(tools, w, d) {
    const { m, shine, sign } = tools
    m.box([0, 0, 0], [w, 2.2, d * 0.4], 0x2a1826, { soft: 0.02 })
    m.with({ glow: 0.75, channel: "neon" }, () =>
      m.box([0, 0.5, d * 0.22], [w - 1.6, 1.55, 0.04], 0xc4d4f4, { soft: 0 }),
    )
    sign(
      {
        text: {
          en: "The End|(please stay seated)",
          es: "Fin|(no se levanten)",
        },
        ink: "#1a1c30",
        font: "grand",
        channel: "neon",
      },
      ...([
        [0, 1.28, d * 0.22 + 0.035],
        [5, 1],
      ] as const),
    )
    // Curtains, half drawn
    for (const side of [-1, 1])
      for (let i = 0; i < 5; i += 1)
        m.post(
          [side * (w / 2 - 0.16 - i * 0.27), 0, d * 0.4],
          0.15,
          2.3,
          i % 2 ? 0xa03040 : 0x8a2434,
          { sides: 7 },
        )
    shine([0, 1.2, 1.4], 0xa8c8ff, 1.4, 7, { channel: "neon" })
  },
  popcorn(tools, w, d, seed) {
    const { m, shine } = tools
    m.box([0, 0, 0], [w, 0.8, d], 0xc8433a, { soft: 0.04 })
    for (let i = 0; i < 4; i += 1)
      m.box(
        [-w * 0.375 + i * w * 0.25, 0.02, d / 2],
        [w * 0.12, 0.76, 0.03],
        P.cream,
        { soft: 0 },
      )
    m.with({ glow: 1 }, () =>
      m.box([-w * 0.2, 0.8, 0], [w * 0.5, 0.7, d * 0.6], 0xffd070, {
        soft: 0.02,
      }),
    )
    for (let i = 0; i < 26; i += 1)
      m.ball(
        [
          -w * 0.2 + (mess(seed + i) - 0.5) * w * 0.44,
          0.88 + mess(i) * 0.2,
          d * 0.31,
        ],
        [0.06, 0.05, 0.04],
        0xfff4cc,
        5,
        3,
      )
    m.box([-w * 0.2, 1.5, 0], [w * 0.56, 0.16, d * 0.7], 0xc8433a, {
      soft: 0.04,
    })
    shine([-w * 0.2, 1.2, d * 0.7], 0xffc860, 1, 3.4)
  },
  ticketGate({ m }, w, d) {
    const [long, turn] = w > d ? [w, 1] : [d, 0]
    m.at({ turn }, () => {
      m.with({ gloss: 0.8 }, () =>
        m.box([0, 0, 0], [0.26, 0.86, long], 0xb08a4a, { soft: 0.05 }),
      )
      m.rod(
        [
          [0.1, 0.7, 0],
          [0.75, 0.7, 0],
        ],
        0.03,
        P.steel,
        6,
      )
    })
  },
  altar({ m, shine }, w, d) {
    m.with({ layer: "slabs" }, () =>
      m.box([0, 0, 0], [w + 0.5, 0.14, d + 0.5], 0xb5aca4),
    )
    m.box([0, 0.14, 0], [w, 0.78, d], P.white, { soft: 0.03 })
    m.box([0, 0.9, 0], [w * 0.4, 0.05, d + 0.04], 0x8a3a6a, { soft: 0 })
    m.box([0, 0.3, d / 2 + 0.01], [w * 0.4, 0.62, 0.03], 0x8a3a6a, { soft: 0 })
    for (const x of [-w * 0.4, -w * 0.26, w * 0.26, w * 0.4]) {
      m.post([x, 0.92, 0], 0.03, 0.3 + Math.abs(x) * 0.1, P.cream, { sides: 6 })
      m.with({ glow: 4 }, () =>
        m.ball(
          [x, 1.3 + Math.abs(x) * 0.1, 0],
          [0.03, 0.06, 0.03],
          0xffb648,
          6,
          4,
        ),
      )
    }
    // The collection plate has an IOU in it.
    m.lathe(
      [0, 0.95, 0.2],
      [
        [0.1, 0],
        [0.2, 0.05],
        [0, 0.03],
      ],
      P.brass,
      12,
    )
    shine([0, 1.6, 0.3], 0xffa850, 1.3, 5)
  },
  organ({ m }, w, d) {
    m.with({ layer: "planks" }, () =>
      m.box([0, 0, 0], [w, 1, d], 0x6a4428, { soft: 0.03 }),
    )
    m.box([0, 0.72, d / 2 + 0.1], [w * 0.6, 0.07, 0.26], P.white, { soft: 0 })
    m.with({ gloss: 1 }, () => {
      for (let i = 0; i < 11; i += 1)
        m.post(
          [-w * 0.42 + i * w * 0.084, 1, -d * 0.2],
          0.075,
          1.5 - Math.abs(i - 5) * 0.13,
          P.brass,
        )
    })
  },
  font({ m }, w) {
    m.with({ layer: "slabs" }, () =>
      m.lathe(
        [0, 0, 0],
        [
          [w * 0.36, 0],
          [w * 0.2, 0.2],
          [w * 0.2, 0.5],
          [w * 0.5, 0.72],
          [w * 0.5, 0.88],
          [w * 0.4, 0.88],
          [w * 0.36, 0.78],
          [0, 0.78],
        ],
        0xb5aeb4,
        12,
      ),
    )
    m.with({ gloss: 1 }, () =>
      m.lathe(
        [0, 0.82, 0],
        [
          [w * 0.39, 0],
          [0, 0.001],
        ],
        0x5f8aa8,
        12,
      ),
    )
    m.ball([0.1, 0.86, 0], [0.09, 0.07, 0.07], P.yellow, 7, 5)
  },
  piano({ m }, w, d) {
    m.with({ gloss: 1 }, () => {
      m.box([0, 0, -d * 0.12], [w, 1.12, d * 0.62], 0x3a2430, { soft: 0.05 })
      m.box([0, 0.6, d * 0.26], [w, 0.12, d * 0.36], 0x3a2430, { soft: 0.03 })
    })
    m.box([0, 0.72, d * 0.3], [w - 0.2, 0.03, d * 0.2], P.white, { soft: 0 })
    for (let i = 0; i < 14; i += 1)
      if (i % 7 !== 2 && i % 7 !== 6)
        m.box(
          [(i / 14 - 0.46) * (w - 0.2), 0.75, d * 0.26],
          [0.05, 0.02, d * 0.12],
          P.dark,
          { soft: 0 },
        )
    m.lathe(
      [0, 0, d * 0.75],
      [
        [0.2, 0.4],
        [0.22, 0.46],
        [0, 0.48],
      ],
      0x8a3a34,
      10,
    )
    m.post([0, 0, d * 0.75], 0.05, 0.42, P.iron)
  },
  reception(tools, w, d, _seed, house) {
    const { m, shine, sign } = tools
    const color = house === "hotel" ? 0x6a3428 : 0x7a5a38
    m.with({ layer: "planks", gloss: 0.7 }, () =>
      m.box([0, 0, 0], [w, 0.96, d - 0.1], color, { soft: 0.04 }),
    )
    m.with({ gloss: 1 }, () =>
      m.box(
        [0, 0.96, 0],
        [w + 0.08, 0.07, d + 0.04],
        house === "hotel" ? 0xd8c8b0 : 0xc99a5a,
        { soft: 0.02 },
      ),
    )
    m.with({ gloss: 1 }, () =>
      m.lathe(
        [w * 0.2, 1.03, 0.1],
        [
          [0.12, 0],
          [0.1, 0.07],
          [0.02, 0.12],
          [0, 0.15],
        ],
        P.brass,
        10,
      ),
    )
    m.box([-w * 0.1, 1.03, 0], [0.5, 0.05, 0.36], P.white, { soft: 0.01 })
    m.post([-w * 0.38, 1.03, -0.1], 0.03, 0.28, P.brass)
    m.with({ glow: 1.6 }, () =>
      m.lathe(
        [-w * 0.38, 1.26, -0.1],
        [
          [0.18, 0],
          [0.1, 0.18],
          [0, 0.19],
        ],
        0xffd48a,
        9,
      ),
    )
    shine([-w * 0.38, 1.5, 0.3], WARM, 0.9, 3.4)
    if (house === "hotel")
      sign(
        {
          text: { en: "NO CHECK-OUT", es: "NO HAY SALIDA" },
          ink: "#f4d890",
          board: "#2c1a1c",
          rim: "#d9a441",
          font: "grand",
        },
        ...([
          [0, 0.5, d / 2 - 0.02],
          [w * 0.7, 0.42],
        ] as const),
      )
    else
      sign(
        {
          text: {
            en: "LOST PROPERTY & LOST GUESTS",
            es: "OBJETOS Y HUÉSPEDES PERDIDOS",
          },
          ink: "#3a2a1c",
          board: "#f0e2c0",
          font: "plain",
        },
        ...([
          [0, 0.5, d / 2 - 0.02],
          [w * 0.86, 0.34],
        ] as const),
      )
  },
  fridge(tools, w, d, _seed, house) {
    const { m, shine } = tools
    m.with({ gloss: 0.8 }, () =>
      m.box([0, 0, 0], [w, 1.7, d], 0xe4ece8, { soft: 0.08 }),
    )
    m.box([w * 0.36, 0.7, d / 2 + 0.02], [0.05, 0.5, 0.05], P.steel)
    m.lying([0, 1.702, 0], [w * 0.7, d * 0.6], 0xf4f8f4)
    // Something holds a note on it: whose it is that is eaten
    m.box([-w * 0.12, 1, d / 2], [0.24, 0.3, 0.02], P.yellow, { soft: 0 })
    if (house === "hotel") {
      m.with({ glow: 1.4 }, () =>
        m.box(
          [-w / 2 + 0.03, 0.08, d / 2 + 0.01],
          [0.05, 1.5, 0.03],
          0xbfeaff,
          { soft: 0 },
        ),
      )
      shine([-w / 2, 0.8, d / 2 + 0.3], 0xbfeaff, 1, 3)
    }
  },
  trolley(tools, w, d, seed) {
    const { m } = tools
    const [long, wide, turn] = w >= d ? [w, d, 0] : [d, w, 1]
    m.at({ turn }, () => {
      m.with({ gloss: 1 }, () => {
        m.box([0, 0.2, 0], [long, 0.08, wide * 0.8], P.brass, { soft: 0.03 })
        for (const x of [-1, 1]) {
          for (const z of [-1, 1])
            m.ball(
              [x * long * 0.38, 0.1, z * wide * 0.3],
              [0.09, 0.1, 0.05],
              P.rubber,
              7,
              5,
            )
          m.rod(
            [
              [x * (long / 2 - 0.05), 0.24, 0],
              [x * (long / 2 - 0.05), 1.3, 0],
              [x * long * 0.3, 1.6, 0],
              [0, 1.68, 0],
            ],
            0.03,
            P.brass,
            6,
          )
        }
      })
      suitcase(tools, [-long * 0.2, 0.28, 0], pick(COLORFUL, seed), {
        isFlat: true,
      })
      suitcase(tools, [long * 0.2, 0.28, 0], pick(COLORFUL, seed + 1), {
        turn: 1,
      })
      suitcase(tools, [-long * 0.18, 0.53, 0], 0x9a5a34, {
        isFlat: true,
        turn: 0.2,
      })
    })
  },
  pillar({ m, shine }, w, _d, _seed, house) {
    if (house === undefined) {
      // One of four that hold the roof over the pumps, or over the hotel's door
      m.with({ gloss: 0.5 }, () =>
        m.box([0, 0, 0], [w, 2.5, w], 0xeee6d2, { soft: 0.06 }),
      )
      m.box([0, 0, 0], [w + 0.14, 0.4, w + 0.14], P.red, { soft: 0.05 })
      return
    }
    m.with({ gloss: 0.9 }, () => {
      m.lathe(
        [0, 0, 0],
        [
          [w * 0.6, 0],
          [w * 0.6, 0.14],
          [w * 0.42, 0.24],
          [w * 0.38, 2.1],
          [0, 2.1],
        ],
        0xd8b8a0,
        12,
      )
    })
    m.with({ glow: 2.4 }, () =>
      m.ball([0, 1.5, w * 0.5], [0.1, 0.13, 0.1], 0xffd48a, 8, 6),
    )
    shine([0, 1.6, w * 0.8], 0xffd48a, 0.8, 4)
  },
  cage({ m }, w, d) {
    m.box([0, 0, 0], [w, 0.5, d], 0x8a5a38, { soft: 0.02 })
    m.box([0, 0.5, 0], [w, 0.05, d], 0xc9b48a)
    for (let i = 0; i <= 6; i += 1)
      for (const z of [-d / 2 + 0.03, d / 2 - 0.03])
        m.post([(i / 6 - 0.5) * (w - 0.06), 0.52, z], 0.012, 0.5, P.steel, {
          sides: 4,
        })
    m.box([0, 1.02, 0], [w, 0.04, d], P.steel)
    // The hamster runs the school now.
    m.ball([0.1, 0.62, 0.1], [0.11, 0.08, 0.08], 0xd8944a, 7, 5)
    m.box([-0.2, 0.55, 0.1], [0.2, 0.13, 0.12], 0x4a3226, { soft: 0.02 })
  },
  crates(tools, w, d, seed) {
    const size = Math.min(w, d) * 0.56
    crate(tools, [-w / 2 + size / 2, 0, -d / 2 + size / 2], size, seed)
    crate(
      tools,
      [w / 2 - size / 2, 0, -d / 2 + size / 2 + 0.05],
      size,
      seed + 1,
    )
    crate(
      tools,
      [w / 2 - size / 2 - 0.1, 0, d / 2 - size / 2],
      size * 0.86,
      seed + 2,
    )
    crate(
      tools,
      [-w * 0.1, size * 0.86, -d / 2 + size / 2],
      size * 0.8,
      seed + 3,
    )
  },
  boards({ m }, w, d) {
    const [long, turn] = w > d ? [w, 0] : [d, 1]
    m.at({ turn }, () =>
      m.with({ layer: "planks" }, () => {
        for (const [i, lean] of [0.12, -0.16, 0.08].entries())
          for (const z of [-0.12, 0.12])
            m.rod(
              [
                [-long / 2 - 0.1, 0.35 + i * 0.6 - lean, z],
                [long / 2 + 0.1, 0.35 + i * 0.6 + lean, z],
              ],
              0.13,
              i === 1 ? 0xc4955a : 0xa87a48,
              4,
            )
      }),
    )
  },
}
