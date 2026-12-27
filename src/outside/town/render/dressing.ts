import { HOUSES, houseOf } from "@/src/outside/town/sim/map/houses"
import type { HouseId, Side } from "@/src/outside/town/sim/map/kinds"
import { placeAt, PLACES } from "@/src/outside/town/sim/map/places"
import {
  AMBER,
  COLD,
  COLORFUL,
  mess,
  PAINT,
  pick,
  TURNS,
  WARM,
  type Tools,
} from "./building"
import { bulbs } from "./bigThings"
import { partsOf } from "./houses"
import type { Vec } from "./mason"
import { CUT } from "./material"
import type { Sign } from "./signs"
import { bottle, chair, suitcase } from "./streetThings"

/* What is written on houses, hangs over streets and lies about: the town's jokes and stories. */

const P = PAINT

/** By lamps one finds home: those near the inn are amber, and burn. */
export const lampPost = (tools: Tools, x: number, z: number, seed: number) => {
  const { m, shine } = tools
  const danger = placeAt(PLACES, { x, y: z })?.danger ?? 2
  const isHome = danger <= 1
  const own = mess(seed)
  const color = isHome ? AMBER : COLD
  const channel =
    !isHome && own > (danger >= 3 ? 0.5 : 0.7) ? "dying" : "steady"
  // Some are out for good, further out.
  const isOut = danger >= 2 && own < 0.12
  m.with({ gloss: 0.6 }, () => {
    m.lathe(
      [0, 0, 0],
      [
        [0.2, 0],
        [0.2, 0.12],
        [0.1, 0.24],
        [0.055, 0.5],
        [0.05, 2.5],
        [0.09, 2.56],
        [0.05, 2.62],
      ],
      P.iron,
      8,
    )
    m.lathe(
      [0, 2.62, 0],
      [
        [0.1, 0],
        [0.19, 0.36],
      ],
      P.iron,
      4,
    )
    m.lathe(
      [0, 2.98, 0],
      [
        [0.26, 0],
        [0.08, 0.17],
        [0.05, 0.26],
        [0, 0.3],
      ],
      P.iron,
      4,
    )
  })
  m.with({ glow: isOut ? 0 : isHome ? 3.4 : 2.6, channel }, () =>
    m.ball([0, 2.8, 0], [0.16, 0.18, 0.16], color, 8, 6),
  )
  if (!isOut)
    shine([0, 2.8, 0], color, isHome ? 2.1 : 1.45, isHome ? 8.5 : 7, {
      channel,
    })
}

const both = (en: string, es: string) => ({ en, es })
const SHOP = { font: "shop", rim: "#d9a441" } as const

export const dressHouses = (tools: Tools) => {
  const { m, sign, shine } = tools
  /** Something on a wall: `at` tiles along it, its middle so high. */
  const on = (
    id: HouseId,
    side: Side,
    at: number,
    y: number,
    make: (part: number) => void,
  ) => {
    const house = houseOf(id)
    const { near } = partsOf(HOUSES.indexOf(house))
    const place =
      side === "south"
        ? { x: house.x + at, z: house.y + house.depth }
        : { x: house.x + house.width, z: house.y + at }
    m.at({ ...place, y, turn: TURNS[side] }, () => make(near))
  }
  const write = (
    id: HouseId,
    side: Side,
    at: number,
    y: number,
    size: readonly [number, number],
    what: Sign,
    frame = P.oak,
  ) =>
    on(id, side, at, y, (part) => {
      const house = y > CUT ? part : undefined
      if (what.board)
        m.with({ house, layer: "planks" }, () =>
          m.box(
            [0, -size[1] / 2 - 0.05, 0.05],
            [size[0] + 0.12, size[1] + 0.1, 0.1],
            frame,
            { soft: 0.02 },
          ),
        )
      sign(what, [0, 0, what.board ? 0.112 : 0.09], size, { house })
      if (!what.board && what.glow)
        shine([0, 0, 0.7], Number(`0x${what.ink.slice(1)}`), 1.2, 6, {
          channel: what.channel,
        })
    })
  const neon = (
    en: string,
    es: string,
    ink: string,
    channel: "neon" | "steady" | "dying" = "neon",
  ): Sign => ({
    ...{ text: both(en, es), ink, channel },
    ...{ font: "neon", glow: 3.2 },
  })
  const note = (en: string, es: string): Sign => ({
    text: both(en, es),
    ink: "#4a3426",
    board: "#f7efd8",
    font: "hand",
  })

  // Home: it is seen from far.
  write("inn", "south", 8, 2.76, [4.6, 0.6], {
    text: both("THE INN", "LA POSADA"),
    ink: "#ffe2a4",
    board: "#7a2a2c",
    ...SHOP,
    glow: 0.7,
  })
  on("inn", "south", 8, 2.62, (part) => {
    m.with({ house: part }, () =>
      bulbs(tools, [-2.4, 0.5, 0.16], [2.4, 0.5, 0.16], 13),
    )
    shine([0, -0.4, 1.3], WARM, 1.7, 8, { isUnseen: true })
  })
  write(
    "inn",
    "east",
    9.4,
    2.75,
    [2.6, 0.9],
    neon("rooms", "camas", "#ff8a5c", "steady"),
  )
  write(
    "inn",
    "south",
    9.35,
    1.45,
    [0.62, 0.5],
    note(
      "Please wipe|your feet|and your tears",
      "Límpiese|los pies|y las lágrimas",
    ),
  )
  for (const at of [7.4, 8.8])
    on("inn", "south", at, 1.75, () => {
      m.box([0, 0, 0.1], [0.05, 0.05, 0.2], P.iron)
      m.with({ glow: 3.4 }, () =>
        m.lathe(
          [0, -0.16, 0.24],
          [
            [0.06, 0],
            [0.12, 0.2],
            [0.04, 0.28],
          ],
          0xffc070,
          8,
        ),
      )
    })

  write("bakery", "south", 5, 2.72, [4.6, 0.52], {
    text: both("OUR DAILY BREAD", "EL PAN NUESTRO"),
    ink: "#5a3018",
    board: "#f3dca8",
    ...SHOP,
  })
  write(
    "bakery",
    "south",
    3.72,
    1.35,
    [0.48, 0.5],
    note("Back in|5 minutes.|(June)", "Vuelvo en|5 minutos.|(junio)"),
  )
  write("chemist", "south", 6, 2.72, [5.6, 0.52], {
    text: both("PILLS, POTIONS & PATIENCE", "PÍLDORAS, POCIONES Y PACIENCIA"),
    ink: "#f4f0e0",
    board: "#2f5f52",
    ...SHOP,
  })
  write(
    "chemist",
    "south",
    4.7,
    1.4,
    [0.5, 0.5],
    note("Cures all|but guests", "Lo cura todo|menos huéspedes"),
  )
  on("chemist", "east", 6.4, 3.1, (part) => {
    m.with({ house: part, glow: 3, channel: "neon" }, () => {
      m.box([0, -0.42, 0.1], [0.28, 0.84, 0.1], 0x4cff8a, { soft: 0 })
      m.box([0, -0.14, 0.1], [0.84, 0.28, 0.1], 0x4cff8a, { soft: 0 })
    })
    shine([0, 0, 0.8], 0x4cff8a, 1.2, 6, { channel: "neon" })
  })
  write(
    "wash",
    "south",
    4.2,
    2.36,
    [5, 0.62],
    neon("Come Clean", "Juego Limpio", "#5cd8ff"),
  )
  write(
    "wash",
    "south",
    7.72,
    1.35,
    [0.46, 0.5],
    note("We keep|one sock|per wash", "Un calcetín|por lavado|es nuestro"),
  )
  write("undertaker", "south", 5, 2.72, [4.6, 0.54], {
    text: both("THE LAST RESORT", "EL ÚLTIMO RESORT"),
    ink: "#e8d8b0",
    board: "#2c2438",
    font: "grand",
    rim: "#a89060",
  })
  write(
    "undertaker",
    "south",
    6.5,
    1.4,
    [0.6, 0.44],
    note("Late check-out|possible", "Salida tardía|posible"),
  )
  write("hardware", "east", 6, 2.72, [5.6, 0.56], {
    text: both("BOLTS, NAILS & EXCUSES", "TORNILLOS, CLAVOS Y EXCUSAS"),
    ink: "#fff0c4",
    board: "#35593e",
    ...SHOP,
  })
  write(
    "hardware",
    "east",
    7.6,
    1.4,
    [0.5, 0.56],
    note(
      "Whoever has|our ladder:|we know",
      "Quien tenga|la escalera:|lo sabemos",
    ),
  )
  write("church", "east", 4.4, 1.35, [1, 0.72], {
    text: both(
      "EVENSONG AT 7|BRING A TORCH|AND A FRIEND",
      "VÍSPERAS A LAS 7|TRAIGAN LINTERNA|Y UN AMIGO",
    ),
    ink: "#f0e8d4",
    board: "#2e3a4c",
    font: "plain",
  })
  write("school", "south", 11, 2.62, [3.4, 0.4], {
    text: both("SCHOOL", "ESCUELA"),
    ink: "#f8f0d0",
    board: "#3f7090",
    font: "plain",
  })
  write(
    "school",
    "south",
    9.5,
    1.4,
    [0.62, 0.56],
    note("NO RUNNING!|(exceptions|today)", "¡NO CORRER!|(hoy hay|excepciones)"),
  )
  write(
    "cinema",
    "south",
    10,
    4.7,
    [7, 1.2],
    neon("Rialto", "Rialto", "#ff5c8a"),
  )
  write(
    "cinema",
    "south",
    10,
    3.36,
    [7.6, 0.86],
    {
      text: both(
        "THE GUEST WHO WOULDN'T LEAVE|7th week · nobody has come out",
        "EL HUÉSPED QUE NO SE IBA|7.ª semana · nadie ha salido",
      ),
      ink: "#2a1a24",
      board: "#fff0c8",
      font: "wide",
      glow: 0.75,
      rim: "#c8433a",
    },
    P.red,
  )
  on("cinema", "south", 10, 2.8, (part) => {
    m.with({ house: part }, () => {
      m.box([0, -0.1, 0.6], [8.2, 0.16, 1.2], P.red, { soft: 0.04 })
      bulbs(tools, [-4, -0.02, 1.22], [4, -0.02, 1.22], 21)
    })
    for (const x of [-2.4, 2.4])
      shine([x, -0.4, 1], 0xffc070, 1.5, 6, { isUnseen: true })
  })
  write(
    "petrol",
    "south",
    5.5,
    2.72,
    [5.6, 0.56],
    {
      text: both(
        "LAST PETROL BEFORE NOTHING",
        "ÚLTIMA GASOLINA ANTES DE LA NADA",
      ),
      ink: "#fff4d8",
      board: "#c23a30",
      font: "plain",
      glow: 0.5,
    },
    P.red,
  )
  write("station", "south", 14.2, 2.95, [6.4, 0.56], {
    text: both("MUCH WAITING", "VILLAESPERA"),
    ink: "#f8ecc8",
    board: "#27404c",
    font: "plain",
    rim: "#f8ecc8",
  })
  write("station", "south", 10.7, 1.5, [0.9, 0.7], {
    text: both("ALL TRAINS|LATER", "TODOS LOS TRENES|MÁS TARDE"),
    ink: "#ffcf5c",
    board: "#1c1e2a",
    font: "plain",
    glow: 0.7,
  })
  write("hotel", "south", 13.5, 7.4, [9.4, 1.5], {
    ...neon("GRAND HOTEL", "GRAN HOTEL", "#ffce5c"),
    font: "grand",
  })
  write("hotel", "south", 13.5, 3.5, [3.8, 0.46], {
    text: both("NOBODY EVER LEAVES", "NADIE SE MARCHA NUNCA"),
    ink: "#f4d890",
    board: "#4a1c24",
    font: "grand",
  })
  // Its canopy, on two pillars
  on("hotel", "south", 13.5, 0, (part) => {
    m.with({ house: part }, () => {
      m.box([0, 2.6, 1.5], [6, 0.2, 3.1], 0x8c2f38, { soft: 0.05 })
      bulbs(tools, [-2.9, 2.62, 3.08], [2.9, 2.62, 3.08], 15)
      bulbs(tools, [3.04, 2.62, 0], [3.04, 2.62, 3], 8)
    })
    m.with({ layer: "carpet" }, () =>
      m.lying([0, 0.02, 2.2], [2.4, 4.4], 0x84424c),
    )
    shine([0, 2.3, 2], 0xffcf80, 2, 7, { isUnseen: true })
  })
  write(
    "pinkHouse",
    "south",
    3.1,
    1.75,
    [0.7, 0.36],
    note("Not in.|Not even now.", "No estoy.|Ahora tampoco."),
  )
  write(
    "narrowHouse",
    "south",
    2.6,
    1.6,
    [0.5, 0.44],
    note("Beware of|the aunt", "Cuidado con|la tía"),
  )
  write(
    "greenHouse",
    "south",
    3,
    1.8,
    [0.7, 0.34],
    note("Gone fishing", "Fui a pescar"),
  )
}

/** A board on two posts, or one. */
const boardAt = (
  tools: Tools,
  x: number,
  z: number,
  size: readonly [number, number],
  what: Sign,
  turn = 0,
  high = 1.2,
) => {
  const { m, sign } = tools
  m.at({ x, z, turn }, () => {
    const posts = size[0] > 1.2 ? [-size[0] / 2 + 0.1, size[0] / 2 - 0.1] : [0]
    for (const px of posts)
      m.box([px, 0, -0.03], [0.09, high + size[1] / 2, 0.07], P.oak, {
        soft: 0.01,
      })
    m.with({ layer: "planks" }, () =>
      m.box([0, high - size[1] / 2, 0.02], [size[0], size[1], 0.07], 0xcaa06a, {
        soft: 0.02,
      }),
    )
    sign(what, [0, high, 0.065], [size[0] - 0.06, size[1] - 0.06])
  })
}
const painted = (
  en: string,
  es: string,
  ink = "#3a2414",
  board?: string,
): Sign => ({ text: both(en, es), ink, board, font: "hand" })

const line = ({ m }: Tools, from: Vec, to: Vec, seed: number, sag = 0.25) => {
  const at = (t: number): Vec => [
    from[0] + (to[0] - from[0]) * t,
    from[1] + (to[1] - from[1]) * t - Math.sin(t * Math.PI) * sag,
    from[2] + (to[2] - from[2]) * t,
  ]
  m.rod([0, 0.25, 0.5, 0.75, 1].map(at), 0.012, 0xcfc8b8, 4)
  const long = Math.hypot(to[0] - from[0], to[2] - from[2])
  const many = Math.floor(long / 0.75)
  for (let i = 0; i < many; i += 1) {
    if (mess(seed + i) < 0.15) continue
    const [one, two] = [
      at((i + 0.2) / many),
      at((i + 0.2 + 0.3 + mess(seed + i * 3) * 0.4) / many),
    ]
    const color = pick(
      [P.white, P.cream, 0xa9cbe0, P.pink, P.red, P.yellow, P.teal],
      seed + i * 7,
    )
    m.cloth(
      one,
      two,
      0.36 + mess(seed + i * 5) * 0.5,
      color,
      mess(seed + i * 9) > 0.7 ? P.white : undefined,
    )
  }
}
const flags = ({ m }: Tools, from: Vec, to: Vec, seed: number, sag = 0.5) => {
  const at = (t: number): Vec => [
    from[0] + (to[0] - from[0]) * t,
    from[1] + (to[1] - from[1]) * t - Math.sin(t * Math.PI) * sag,
    from[2] + (to[2] - from[2]) * t,
  ]
  m.rod(
    Array.from({ length: 9 }, (_, i) => at(i / 8)),
    0.012,
    0xcfc8b8,
    4,
  )
  const many = Math.floor(Math.hypot(to[0] - from[0], to[2] - from[2]) / 0.42)
  for (let i = 0; i < many; i += 1) {
    const [one, two] = [at((i + 0.12) / many), at((i + 0.88) / many)]
    const low: Vec = [
      (one[0] + two[0]) / 2,
      (one[1] + two[1]) / 2 - 0.34,
      (one[2] + two[2]) / 2,
    ]
    m.with({ channel: "cloth" }, () =>
      m.patch(
        [low, low, two, one],
        pick(COLORFUL, seed + i),
        undefined,
        [1, 1, 0, 0],
      ),
    )
  }
}

/** Everything that belongs to no thing of the map, by where it is. */
export const DRESSING: readonly Readonly<{
  x: number
  z: number
  make: (tools: Tools) => void
}>[] = [
  // The party: lights and flags between the square's lamps, and what has fallen
  {
    ...{ x: 48, z: 70 },
    make(tools) {
      const { m, shine } = tools
      const colors = [0xffc46a, 0xff8a6a, 0xffd890, 0x9adf9a]
      const strings: readonly (readonly [Vec, Vec])[] = [
        [
          [48.2, 3, 63.6],
          [41.6, 3, 73.8],
        ],
        [
          [41.6, 3, 73.8],
          [46.8, 2.9, 77.4],
        ],
        [
          [48.2, 3, 63.6],
          [56.2, 3, 63.6],
        ],
        [
          [56.2, 3, 63.6],
          [56.4, 2.9, 74.4],
        ],
      ]
      for (const [i, [from, to]] of strings.entries()) {
        const long = Math.hypot(to[0] - from[0], to[2] - from[2])
        m.rod(
          Array.from({ length: 9 }, (_, by): Vec => {
            const t = by / 8
            return [
              from[0] + (to[0] - from[0]) * t,
              from[1] + (to[1] - from[1]) * t - Math.sin(t * Math.PI) * 0.6,
              from[2] + (to[2] - from[2]) * t,
            ]
          }),
          0.012,
          P.dark,
          4,
        )
        bulbs(tools, from, to, Math.round(long * 1.4), 0.66, colors)
        for (const t of [0.3, 0.7])
          shine(
            [
              from[0] + (to[0] - from[0]) * t,
              2.4,
              from[2] + (to[2] - from[2]) * t,
            ],
            [0xffc070, 0xff9a6a][i % 2],
            0.8,
            5,
            { isUnseen: true },
          )
      }
      flags(tools, [41.6, 2.9, 82.6], [47, 2.7, 77.2], 3)
      flags(tools, [48.2, 2.8, 63.6], [46.8, 2.8, 65.8], 9, 0.2)
      flags(tools, [56.4, 2.9, 74.4], [62.8, 2.9, 78.4], 15)
      for (let i = 0; i < 26; i += 1) {
        const [x, z] = [41.6 + mess(i) * 5.4, 65.6 + mess(i + 40) * 16]
        if (i < 9)
          chair(
            tools,
            [x < 44 ? 42.7 : 45.3, 0, z],
            (x < 44 ? 1 : 3) + (mess(i + 3) - 0.5) * 0.7,
            pick([0x8a5a3c, P.cream, P.teal], i),
            mess(i + 8) > 0.68,
          )
        else
          m.lying([x, 0.014, z], [0.12, 0.07], pick(COLORFUL, i), mess(i) * 4)
      }
      for (const [x, z] of [
        [46, 71.4],
        [42.2, 80],
        [45.6, 74.4],
      ] as const)
        m.with({ gloss: 0.9 }, () =>
          m.ball([x, 0.2, z], [0.18, 0.2, 0.18], pick(COLORFUL, x), 9, 7),
        )
      bottle(tools, [46.4, 0, 72.6], 0x4f7a48)
    },
  },
  {
    ...{ x: 60, z: 74 },
    make(tools) {
      boardAt(
        tools,
        59.7,
        64.6,
        [1.5, 0.6],
        painted(
          "STREET PARTY|everyone's going",
          "FIESTA EN LA CALLE|se van todos",
        ),
      )
      tools.sign(
        painted("Do not tip the fish", "No dar propina al pez", "#3a3450"),
        [52, 0.62, 76.02],
        [1.8, 0.18],
        { faces: "up" },
      )
      tools.sign(
        painted("It's for you", "Es para usted", "#3a2414", "#f7efd8"),
        [62.55, 1.45, 75.13],
        [0.42, 0.24],
      )
    },
  },
  // Washing over the alley and the lane, still out
  {
    x: 81,
    z: 70,
    make: (tools) => {
      line(tools, [78, 2.6, 70.2], [84, 2.6, 70.2], 4)
      line(tools, [78, 2.75, 73.4], [84, 2.75, 72.6], 30)
    },
  },
  {
    x: 71,
    z: 64.5,
    make: (tools) => {
      line(tools, [69.6, 2.75, 62], [69.6, 2.75, 67], 11)
      line(tools, [89, 2.7, 62], [89.6, 2.7, 66], 71)
    },
  },
  {
    x: 40,
    z: 47,
    make: (tools) => line(tools, [48.4, 2.8, 43], [48.6, 2.8, 50], 51),
  },
  {
    ...{ x: 72, z: 81 },
    make(tools) {
      const { m, sign } = tools
      // The bus stop
      m.at({ x: 66.8, z: 84.6 }, () => {
        m.box([0, 1.7, 0], [0.62, 0.62, 0.07], P.blue, { soft: 0.03 })
        sign(
          {
            text: both("BUS|LEAVES|WITHOUT YOU", "BUS|SALE|SIN USTED"),
            ink: "#fff6da",
            board: "#2f5f98",
            font: "plain",
          },
          [0, 2.01, 0.045],
          [0.56, 0.56],
        )
      })
      // What fell on the way to it
      for (let i = 0; i < 7; i += 1) {
        const [x, z] = [69 + mess(i) * 13, 80.4 + mess(i + 20) * 1.6]
        if (i < 3)
          suitcase(tools, [x, 0, z], pick(COLORFUL, i + 5), {
            isFlat: true,
            turn: mess(i) * 3,
          })
        else
          m.lying(
            [x, 0.013, z],
            [0.4, 0.24],
            pick([P.white, P.pink, 0xa9cbe0, P.red], i),
            mess(i) * 4,
          )
      }
      m.box([73.2, 0, 81.7], [0.14, 0.09, 0.3], P.red, { soft: 0.04 })
    },
  },
  // Where one can go, from the inn's door on
  {
    ...{ x: 83, z: 79 },
    make(tools) {
      const { m, sign } = tools
      m.at({ x: 84.4, z: 78.6 }, () => {
        m.post([0, 0, 0], 0.06, 2.3, P.oak)
        const ways = [
          [
            2.05,
            both("SQUARE (mind the soup)", "PLAZA (ojo con la sopa)"),
            -0.4,
          ],
          [1.75, both("LIDO (no water)", "PISCINA (sin agua)"), 0.35],
          [1.45, both("GRAND HOTEL (don't)", "GRAN HOTEL (no vaya)"), -0.35],
        ] as const
        for (const [y, text, x] of ways) {
          m.box([x, y - 0.12, 0.08], [1.7, 0.25, 0.05], P.cream, { soft: 0.02 })
          sign(
            { text, ink: "#4a2a1c", font: "plain" },
            [x, y, 0.115],
            [1.6, 0.2],
          )
        }
      })
    },
  },
  // The bandstand has only the ribs of its roof left, and its lights.
  {
    ...{ x: 54, z: 93.3 },
    make(tools) {
      const { m } = tools
      const posts = [
        [50.75, 91.15],
        [53.95, 90.55],
        [57.15, 91.15],
        [57.15, 95.55],
        [53.95, 96.15],
        [50.75, 95.55],
      ] as const
      const top: Vec = [53.95, 4.1, 93.35]
      posts.forEach(([x, z], i) => {
        const [nx, nz] = posts[(i + 1) % posts.length]
        m.rod(
          [
            [x, 2.5, z],
            [nx, 2.5, nz],
          ],
          0.07,
          0xf0e8d4,
          5,
        )
        m.rod(
          [[x, 2.5, z], [(x + top[0]) / 2, 3.6, (z + top[2]) / 2], top],
          0.05,
          0xf0e8d4,
          5,
        )
        bulbs(
          tools,
          [x, 2.38, z],
          [nx, 2.38, nz],
          8,
          0.12,
          [0xffc46a, 0xffe0a0],
        )
      })
      m.ball(top, [0.16, 0.2, 0.16], P.brass)
    },
  },
  // The proposal: petals from the table in the park to the canal
  {
    ...{ x: 60, z: 95 },
    make(tools) {
      const { m, shine } = tools
      m.box([61.55, 0.76, 90.5], [0.12, 0.08, 0.12], 0x7a2a3c, { soft: 0.02 })
      m.with({ glow: 1.6 }, () =>
        m.ball([61.55, 0.9, 90.5], [0.03, 0.03, 0.03], 0xd8f0ff, 6, 4),
      )
      shine([61.5, 1.2, 90.5], 0xffb060, 1, 3.6)
      for (let i = 0; i < 60; i += 1) {
        const t = i / 60
        const x = 61.4 - t * 6.6 + Math.sin(t * 9) * 0.5 + (mess(i) - 0.5) * 0.5
        m.lying(
          [x, 0.02, 91.4 + t * 12 + (mess(i + 9) - 0.5) * 0.5],
          [0.13, 0.09],
          i % 4 ? 0xe04a62 : 0xf08a9a,
          mess(i) * 4,
        )
      }
      // Two pairs of shoes at the water, side by side
      for (const [x, color] of [
        [54.4, P.dark],
        [54.62, P.dark],
        [55, P.red],
        [55.18, P.red],
      ] as const)
        m.box([x, 0, 103.5], [0.13, 0.11, 0.3], color, { soft: 0.05 })
    },
  },
  // The cat burglar: a rope over the street, and what fell from a sack
  {
    ...{ x: 48, z: 58 },
    make(tools) {
      const { m } = tools
      m.rod(
        [
          [47.6, 4.9, 57],
          [50, 4.5, 56],
          [53, 4.4, 55],
          [56.4, 4.8, 54.6],
        ],
        0.03,
        0xc9b489,
        5,
      )
      m.ball([48.7, 0.28, 59.6], [0.32, 0.32, 0.28], 0x6a6478, 9, 6)
      for (let i = 0; i < 9; i += 1) {
        const [x, z] = [49.2 + mess(i) * 3.4, 58.4 + mess(i + 7) * 2.4]
        m.at({ x, z, y: 0.02, turn: mess(i) * 4 }, () => {
          m.rod(
            [
              [-0.14, 0, 0],
              [0.12, 0, 0],
            ],
            0.012,
            P.white,
            4,
          )
          for (const b of [-0.08, -0.02, 0.04])
            m.rod(
              [
                [b, 0, -0.05],
                [b, 0, 0.05],
              ],
              0.009,
              P.white,
              4,
            )
          m.flap([0.1, 0.01, 0.05], [0.2, 0.01, 0], [0.1, 0.01, -0.05], P.white)
        })
      }
      boardAt(
        tools,
        48.7,
        52.4,
        [0.9, 0.5],
        painted("FOR HIRE|come back alive", "SE ALQUILA|vuelva con vida"),
        1,
        0.7,
      )
    },
  },
  // The one who stayed: a letterbox, and gnomes that queue for the shower
  {
    ...{ x: 101, z: 95 },
    make(tools) {
      const { m } = tools
      m.at({ x: 99.4, z: 97.2 }, () => {
        m.post([0, 0, 0], 0.05, 0.9, P.oak)
        m.box([0, 0.9, 0], [0.3, 0.26, 0.44], P.teal, { soft: 0.08 })
      })
      m.box([101.9, 0, 96.5], [0.8, 0.04, 0.4], 0x9a6a34)
      for (let i = 0; i < 6; i += 1)
        m.at(
          {
            x: 98.9 - i * 0.62,
            z: 96.6 + Math.sin(i) * 0.1,
            turn: 1 + (mess(i) - 0.5) * 0.4,
          },
          () => {
            m.lathe(
              [0, 0, 0],
              [
                [0.15, 0],
                [0.16, 0.16],
                [0.1, 0.34],
                [0, 0.36],
              ],
              pick([P.blue, P.green, P.teal, P.red], i),
              8,
            )
            m.ball([0, 0.4, 0.02], [0.1, 0.1, 0.1], 0xe8b48c, 7, 5)
            m.lathe(
              [0, 0.45, 0],
              [
                [0.12, 0],
                [0.05, 0.18],
                [0, 0.32],
              ],
              P.red,
              7,
            )
            m.ball([0, 0.33, 0.09], [0.08, 0.1, 0.05], P.white, 6, 4)
          },
        )
      boardAt(
        tools,
        97.6,
        91.6,
        [1.3, 0.62],
        painted("PRIVATE HOLIDAY|day 214", "VACACIONES PRIVADAS|día 214"),
      )
    },
  },
  {
    x: 70,
    z: 88,
    make: (tools) =>
      boardAt(
        tools,
        72.2,
        89.4,
        [1.5, 0.7],
        painted(
          "LIDO|closed: no water",
          "PISCINA|cerrada: sin agua",
          "#1f4a5c",
        ),
        0,
        1.1,
      ),
  },
  {
    x: 28,
    z: 85,
    make: (tools) =>
      boardAt(tools, 26.2, 83.9, [1.3, 0.6], {
        text: both(
          "QUIET ROOMS|long stays only",
          "SALAS DE SILENCIO|solo largas estancias",
        ),
        ink: "#e8e0f0",
        board: "#3a3450",
        font: "grand",
      }),
  },
  {
    x: 54,
    z: 87,
    make: (tools) =>
      boardAt(
        tools,
        58.6,
        86.6,
        [1.4, 0.5],
        painted("Keep off the grass.|It bites.", "No pisar el césped.|Muerde."),
        0,
        0.8,
      ),
  },
  {
    ...{ x: 114, z: 88 },
    make(tools) {
      const { m, sign, shine } = tools
      // The roof over the pumps is only a frame since the storm, so one sees who is there.
      for (const z of [84.7, 91.7])
        m.box([113.6, 2.5, z], [7.4, 0.24, 0.3], P.cream, { soft: 0.04 })
      for (const x of [110.4, 116.9])
        m.box([x, 2.5, 88.2], [0.3, 0.24, 7.3], P.cream, { soft: 0.04 })
      sign(
        {
          text: both(
            "FULL SERVICE · NO SERVICE",
            "SERVICIO COMPLETO · SIN SERVICIO",
          ),
          ink: "#c23a30",
          font: "plain",
          glow: 0.3,
        },
        [113.6, 2.62, 91.86],
        [6, 0.2],
      )
      for (const x of [111.4, 115.8]) {
        m.with({ glow: 1.8, channel: x < 113 ? "dying" : "steady" }, () =>
          m.box([x, 2.44, 91.6], [1.5, 0.06, 0.16], 0xf4ffe4, { soft: 0 }),
        )
        shine([x, 2.4, 91], 0xf0ffe0, 1.3, 6, {
          channel: x < 113 ? "dying" : "steady",
        })
      }
      m.at({ x: 122.95, z: 88.4 }, () => {
        m.with({ glow: 0.4 }, () =>
          m.box([0, 2.6, 0], [1.3, 1.1, 0.24], P.cream, { soft: 0.05 }),
        )
        sign(
          {
            text: both("PETROL 1.09|FEAR 0.00", "GASOLINA 1.09|MIEDO 0.00"),
            ink: "#c23a30",
            font: "plain",
            glow: 0.3,
          },
          [0, 3.15, 0.13],
          [1.2, 0.9],
        )
        shine([0, 3, 0.8], 0xfff0d0, 0.9, 5)
      })
    },
  },
  {
    ...{ x: 98.5, z: 22 },
    make(tools) {
      const { m, sign, shine } = tools
      m.rod(
        [
          [96.1, 2.5, 22.5],
          [97, 3.3, 22.5],
          [98.5, 3.6, 22.5],
          [100, 3.3, 22.5],
          [100.9, 2.5, 22.5],
        ],
        0.12,
        P.red,
        7,
      )
      m.box([98.5, 2.5, 22.5], [4.4, 0.7, 0.14], 0x5a2a6a, { soft: 0.04 })
      sign(
        {
          text: both(
            "FUN FAIR|fun not guaranteed",
            "FERIA|diversión no garantizada",
          ),
          ink: "#ffe08a",
          font: "wide",
          glow: 1.6,
          channel: "neon",
        },
        [98.5, 2.85, 22.59],
        [4.1, 0.62],
      )
      bulbs(
        tools,
        [96.2, 2.42, 22.62],
        [100.8, 2.42, 22.62],
        14,
        0,
        [0xffc46a, 0xff6a5a, 0x7ad8ff],
      )
      shine([98.5, 2.6, 23.4], 0xffa0d0, 1.6, 7, { channel: "neon" })
      flags(tools, [94.2, 2.9, 20.6], [103.6, 2.9, 13.2], 33)
      flags(tools, [103.6, 2.9, 13.2], [118.8, 2.9, 14.6], 63, 0.7)
    },
  },
  {
    x: 118,
    z: 13,
    make: (tools) =>
      boardAt(
        tools,
        118,
        21,
        [1.3, 0.5],
        painted(
          "You must be this|brave to enter",
          "Hay que ser así|de valiente",
        ),
        0,
        0.8,
      ),
  },
  {
    x: 51,
    z: 38,
    make: (tools) =>
      boardAt(
        tools,
        48.5,
        36.4,
        [1.2, 0.6],
        painted(
          "You are now leaving.|Everyone did.",
          "Aquí se van.|Todos se fueron.",
        ),
        1,
        1,
      ),
  },
  {
    x: 74,
    z: 27,
    make: (tools) =>
      boardAt(
        tools,
        77.2,
        29.4,
        [1.6, 0.6],
        {
          text: both(
            "ROAD CLOSED|for the holidays",
            "CALLE CORTADA|por vacaciones",
          ),
          ink: "#2a2a30",
          board: "#f0b83c",
          font: "plain",
        },
        0,
        1.1,
      ),
  },
  {
    x: 107,
    z: 97,
    make: (tools) =>
      boardAt(
        tools,
        112,
        97.2,
        [2, 0.7],
        {
          text: both(
            "THE WORLD|temporarily shut",
            "EL MUNDO|cerrado temporalmente",
          ),
          ink: "#2a2a30",
          board: "#f0b83c",
          font: "plain",
        },
        0,
        1.2,
      ),
  },
  {
    ...{ x: 97, z: 58 },
    make: (tools) => {
      const { m, sign } = tools
      boardAt(
        tools,
        94.2,
        62.25,
        [1.3, 0.5],
        painted(
          "Dog is nice.|Do not test this.",
          "El perro es bueno.|No lo compruebe.",
        ),
        0,
        0.72,
      )
      m.box([99.2, 0, 57.6], [1.3, 0.9, 1.1], 0xb5663c, { soft: 0.04 })
      m.with({ layer: "roof" }, () => {
        m.patch(
          [
            [98.4, 0.86, 58.3],
            [100, 0.86, 58.3],
            [100, 1.5, 57.6],
            [98.4, 1.5, 57.6],
          ],
          0x4c627c,
        )
      })
      m.lathe(
        [99.2, 0.1, 58.16],
        [
          [0.3, 0],
          [0.3, 0.4],
          [0, 0.6],
        ],
        0x1a1420,
        10,
      )
      sign(
        {
          text: both("REX (retired)", "REX (jubilado)"),
          ink: "#fff0d0",
          font: "hand",
        },
        [99.2, 0.78, 58.17],
        [1, 0.16],
      )
    },
  },
]
