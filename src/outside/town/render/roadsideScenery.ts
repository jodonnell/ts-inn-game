import { Group } from "three"
import { STOOLS } from "@/src/outside/town/sim/map/diner"
import { MILL_ROAD } from "@/src/outside/town/sim/map/forest"
import { moved } from "@/src/outside/town/sim/map/part"
import { HIGHWAY, LOT } from "@/src/outside/town/sim/map/roadsideInn"
import { DINER_AT } from "@/src/outside/town/sim/map/roadsideTown"
import type { HouseId, Side } from "@/src/outside/town/sim/map/kinds"
import { ROADSIDE, SOUTH_AT } from "@/src/outside/town/sim/map/roadside"
import { mess, PAINT, TURNS, type Tools } from "./building"
import { partsOf } from "./houses"
import type { Life } from "./life"
import type { Layer, Mason, Vec } from "./mason"
import { FROST, NEON } from "./roadsideThings"
import type { Scenery } from "./scenery"
import type { Sign } from "./signs"
import { fern, fernsIn, layOnRoad, leftOnRoad, skidMarks } from "./undergrowth"

/*
 * What the town along the highway looks like besides its houses and what stands there: the
 * paint on its roads, its neon, and what hangs over it.
 */

const P = PAINT
const both = (en: string, es: string) => ({ en, es })
const houseOf = (id: HouseId) => ROADSIDE.houses.find((each) => each.id === id)!
const partOf = (id: HouseId) =>
  partsOf(ROADSIDE.houses.indexOf(houseOf(id))).near
const DINER = houseOf("diner")
const CANOPY = houseOf("canopy")
const POLES = ROADSIDE.things.filter(({ kind }) => kind === "telephonePole")
const ROAD = { ...HIGHWAY, y: HIGHWAY.y + SOUTH_AT.y }
/** The empty crossing, where the logging road comes down to the highway. */
const CROSSING = {
  x: MILL_ROAD.x + MILL_ROAD.width / 2,
  z: ROAD.y + ROAD.depth / 2,
}

const [YELLOW, WHITE] = [0xc49a3c, 0xb9b7a8]
const flatsOf =
  (m: Mason) =>
  (
    [x, z, width, depth]: readonly [number, number, number, number],
    color: number,
    layer: Layer = "asphalt",
    y = 0.012,
  ) =>
    m.with({ layer }, () =>
      m.lying([x + width / 2, y, z + depth / 2], [width, depth], color),
    )

const paint = (m: Mason) => {
  const flat = flatsOf(m)
  const [middle, long] = [CROSSING.z, ROAD.width]
  for (const by of [-0.16, 0.06]) flat([0, middle + by, long, 0.1], YELLOW)
  for (const z of [ROAD.y + 0.3, ROAD.y + ROAD.depth - 0.4])
    flat([0, z, long, 0.1], WHITE)
  // The truck came from the east, and hasn't got round the bend.
  skidMarks({ m }, { x: 62, z: CROSSING.z + 2 }, { x: 38.5, z: ROAD.y + 6.6 })
  // Where one stopped, coming down out of the hills
  flat([MILL_ROAD.x, ROAD.y - 0.9, MILL_ROAD.width / 2, 0.35], WHITE, "gravel")
  // Before the inn
  for (let x = LOT.x + 2; x < LOT.x + LOT.width; x += 2.9)
    flat([x, SOUTH_AT.y + LOT.y + 0.6, 0.1, 4], WHITE)
  // The checks of the diner's floor, from the counter to the windows
  const [top, end] = [DINER.y + 5.2, DINER.y + DINER.depth]
  for (let x = DINER.x; x < DINER.x + DINER.width; x += 1)
    for (let z = top; z < end - 0.2; z += 1)
      if ((Math.floor(x) + Math.floor(z)) % 2 === 0)
        flat([x, z, 1, Math.min(1, end - z)], 0x47333f, "tiles")
  // Oil about the pumps, and what else dripped
  for (let i = 0; i < 14; i += 1) {
    const x = CANOPY.x + mess(i) * CANOPY.width
    const z = CANOPY.y + mess(i + 40) * CANOPY.depth
    m.with({ gloss: 1, layer: "plain" }, () =>
      m.lathe(
        [x, 0.011, z],
        [
          [0.2 + mess(i + 80) * 0.5, 0],
          [0, 0.001],
        ],
        ...([0x2f313c, 9] as const),
      ),
    )
  }
}

/** Neon that goes along the edge of a roof, on the two sides that are seen. */
const tubeAlong = (
  { m, shine }: Tools,
  id: HouseId,
  y: number,
  color: number,
  channel: "neon" | "steady",
) => {
  const { x, y: z, width, depth } = houseOf(id)
  const out = 0.22
  const [r, f] = [x + width + out, z + depth + out]
  m.with({ glow: 3, channel, house: partOf(id) }, () => {
    m.box([x + width / 2, y, f], [width + 2 * out, 0.07, 0.07], color, {
      soft: 0,
    })
    m.box([r, y, z + depth / 2], [0.07, 0.07, depth + 2 * out], color, {
      soft: 0,
    })
  })
  for (let at = 1.5; at < width; at += 3.6)
    shine([x + at, 2.2, f + 0.5], color, 0.85, 4, { channel })
  for (let at = 2; at < depth; at += 4)
    shine([r + 0.5, 2.2, z + at], color, 0.7, 4, { channel })
}

const dressHouses = (tools: Tools) => {
  const { m, sign, shine } = tools
  const on = (
    id: HouseId,
    side: Side,
    [at, y]: readonly [number, number],
    size: readonly [number, number],
    what: Sign,
  ) => {
    const { x, y: z, width, depth } = houseOf(id)
    const place =
      side === "south"
        ? { x: x + at, z: z + depth }
        : { x: x + width, z: z + at }
    m.at({ ...place, y, turn: TURNS[side] }, () =>
      sign(what, [0, 0, 0.24], size, { house: partOf(id) }),
    )
  }
  // The diner: two lines of neon round it, bands of chrome, and its name on the roof
  tubeAlong(tools, "diner", 2.98, NEON.pink, "neon")
  tubeAlong(tools, "diner", 2.72, NEON.blue, "steady")
  const { x, y, width, depth } = DINER
  m.with({ gloss: 1, house: partOf("diner") }, () => {
    for (const high of [2.2, 2.38, 2.56]) {
      m.box(
        [x + width / 2, high, y + depth + 0.03],
        [width, 0.08, 0.08],
        0xc4ccd8,
      )
      m.box(
        [x + width + 0.03, high, y + depth / 2],
        [0.08, 0.08, depth],
        0xc4ccd8,
      )
    }
  })
  m.with({ gloss: 1 }, () => {
    m.box([x + 4, 0.18, y + depth + 0.03], [7.9, 0.1, 0.07], 0xc4ccd8)
    m.box([x + 14, 0.18, y + depth + 0.03], [7.9, 0.1, 0.07], 0xc4ccd8)
  })
  on("diner", "south", [9, 3.75], [7, 1.5], {
    ...{ text: both("Dot's Diner", "Diner Dot"), ink: "#ff7fb4", font: "neon" },
    ...{ glow: 3, channel: "neon" },
  })
  on("diner", "east", [8.6, 3.5], [3.4, 0.9], {
    ...{ text: both("Eat", "Comer"), ink: "#8fd8ff", font: "neon" },
    ...{ glow: 2.8, channel: "dying" },
  })
  shine([x + 9, 1.8, y + depth + 1.4], NEON.pink, 1.7, 6.5, { channel: "neon" })
  // The station: a cold band round its canopy, and the bay
  tubeAlong(tools, "canopy", 3.52, FROST, "steady")
  on("canopy", "south", [7.5, 3.86], [5.6, 0.6], {
    ...{ text: both("LAST GAS", "ÚLTIMA GASOLINA"), ink: "#ffffff" },
    ...{ board: "#c43a34", font: "wide", glow: 1.4 },
  })
  on("gasStation", "south", [4.8, 2.5], [4.4, 0.46], {
    ...{ text: both("SNACKS · MAPS · BAIT", "COMIDA · MAPAS · CEBO") },
    ...{ ink: "#ffffff", board: "#2f6fae", font: "plain", glow: 0.9 },
  })
  on("gasStation", "south", [13, 2.5], [3.6, 0.46], {
    ...{ text: both("GARAGE", "TALLER"), ink: "#23262e" },
    ...{ board: "#e0b43c", font: "wide", glow: 0.5 },
  })
  // Lamps under the canopy, cold and too bright
  for (const px of [3, 7.5, 12])
    for (const pz of [1.8, 5.2])
      shine([CANOPY.x + px, 2.4, CANOPY.y + pz], FROST, 1.9, 6.5)
  // Only for now: something of the inn's own to go home to
  const inn = houseOf("roadInn")
  const { door } = ROADSIDE
  shine([door.x + 1, 1.8, inn.y - 1], 0xffb060, 2.6, 9)
  m.with({ glow: 2.6 }, () =>
    m.ball([door.x + 1, 2.5, inn.y - 0.2], [0.16, 0.18, 0.16], 0xffb765, 8, 6),
  )
}

const stool = ({ m }: Tools) => {
  m.with({ gloss: 1 }, () => {
    m.lathe(
      [0, 0, 0],
      [
        [0.2, 0],
        [0.2, 0.04],
        [0.05, 0.08],
        [0.05, 0.36],
      ],
      ...([0xc4ccd8, 9] as const),
    )
    m.post([0, 0.34, 0], 0.22, 0.09, 0xb23a4c)
  })
}

/** Its three lamps hang over the middle of the crossing. Only the amber one still goes. */
const trafficLight = ({ m, shine }: Tools) => {
  const [y, reach] = [4.7, ROAD.depth / 2 + 1.2]
  for (const z of [-reach, reach]) m.post([0, 0, z], 0.09, 5.4, P.iron)
  m.rod(
    [
      [0, 5.3, -reach],
      [0, y + 0.3, 0],
      [0, 5.3, reach],
    ],
    ...([0.025, P.dark, 4] as const),
  )
  m.with({ gloss: 0.6 }, () =>
    m.box([0, y - 0.8, 0], [0.4, 1.1, 0.4], 0xc9a03a, { soft: 0.06 }),
  )
  for (const [i, color] of [0x6fae6a, 0xffa020, 0x7a2a26].entries())
    m.with(i === 1 ? { glow: 3, channel: "dying" } : { gloss: 1 }, () => {
      const high = y - 0.6 + i * 0.34
      m.ball([0, high, 0.2], [0.12, 0.12, 0.06], color, 9, 6)
      m.ball([0.2, high, 0], [0.06, 0.12, 0.12], color, 9, 6)
    })
  shine([0, 2.6, 0], 0xffa020, 1.6, 7, { channel: "dying" })
}

const dressing: Scenery["dressing"] = [
  ...fernsIn(ROADSIDE).map((spot) => ({
    ...{ x: spot.x, z: spot.z, make: (tools: Tools) => fern(tools, spot) },
  })),
  ...leftOnRoad(ROADSIDE).map((left) => ({
    ...{ x: left.x, z: left.z, make: (tools: Tools) => layOnRoad(tools, left) },
  })),
  { ...CROSSING, make: (t) => t.m.at(CROSSING, () => trafficLight(t)) },
  ...STOOLS.map((each) => moved(each, DINER_AT)).map(({ x, y }) => ({
    ...{ x, z: y },
    make: (tools: Tools) => tools.m.at({ x, z: y }, () => stool(tools)),
  })),
  // The wires from pole to pole
  ...POLES.slice(1).map((pole, i) => {
    const from = POLES[i]
    return {
      ...{ x: pole.x, z: pole.y },
      make({ m }: Tools) {
        for (const z of [-0.85, 0.4]) {
          const at = (share: number): Vec => [
            from.x + 0.2 + (pole.x - from.x) * share,
            4.85 - Math.sin(share * Math.PI) * 0.7,
            pole.y + 0.2 + z,
          ]
          m.rod([0, 0.2, 0.4, 0.6, 0.8, 1].map(at), 0.018, P.dark, 3)
        }
      },
    }
  }),
]

/** Nothing moves by itself there yet. */
const createLife = (): Life => ({
  group: new Group(),
  show() {},
  dispose() {},
})

export const ROADSIDE_SCENERY: Scenery = {
  ...{ dressing, paint, dressHouses, createLife },
}
