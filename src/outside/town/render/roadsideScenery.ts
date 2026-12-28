import { dressRefuge } from "./refugeThings"
import { STOOLS } from "@/src/outside/town/sim/map/diner"
import { MILL_ROAD } from "@/src/outside/town/sim/map/forest"
import { moved } from "@/src/outside/town/sim/map/part"
import { HIGHWAY } from "@/src/outside/town/sim/map/lakeside"
import { DINER_AT } from "@/src/outside/town/sim/map/roadsideTown"
import type { HouseId, Side } from "@/src/outside/town/sim/map/kinds"
import { ROADSIDE } from "@/src/outside/town/sim/map/roadside"
import { PAINT, TURNS, type Tools } from "./building"
import { edgeCanopy, layOnCanopy } from "./canopyRoof"
import { layOnLot, LOT_AT } from "./dinerLot"
import { lightDiner } from "./dinerNeon"
import { layOnDiner } from "./dinerRoof"
import { dressDiner } from "./dinerWalls"
import { partsOf } from "./houses"
import { createRoadsideLife, CROSSING, HANGS } from "./roadsideLife"
import { dressBunkhouse } from "./loggers"
import type { Layer, Mason } from "./mason"
import { dressWorkshop } from "./pans"
import { createRoadsideGlow } from "./roadsideLight"
import { FROST, SICKLY } from "./roadsideThings"
import { dressGarage } from "./stationGarage"
import { layOnStationLot, STATION_LOT_AT } from "./stationLot"
import { layOnStation } from "./stationRoof"
import { dressShop } from "./stationShop"
import { dressStation } from "./stationWalls"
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
const farOf = (id: HouseId) => partsOf(ROADSIDE.houses.indexOf(houseOf(id))).far
const DINER = houseOf("diner")
const CANOPY = houseOf("canopy")
const STATION = houseOf("gasStation")
const ROAD = moved(HIGHWAY, ROADSIDE.lakeside)

const WHITE = 0xb9b7a8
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
  // The truck came from the east, and hasn't got round the bend.
  skidMarks({ m }, { x: 62, z: CROSSING.z + 2 }, { x: 38.5, z: ROAD.y + 6.6 })
  // Where one stopped, coming down out of the hills
  flat([MILL_ROAD.x, ROAD.y - 0.9, MILL_ROAD.width / 2, 0.35], WHITE, "gravel")
  // The checks of the diner's floor, from the counter to the windows
  const [top, end] = [DINER.y + 5.2, DINER.y + DINER.depth]
  for (let x = DINER.x; x < DINER.x + DINER.width; x += 1)
    for (let z = top; z < end - 0.2; z += 1)
      if ((Math.floor(x) + Math.floor(z)) % 2 === 0)
        flat([x, z, 1, Math.min(1, end - z)], 0x47333f, "tiles")
}

/** Where the canopy's name is along its front */
const NAME = { from: 4.8, to: 10.2 }

/** The light of what is along the edge of the canopy, on the two sides that are seen. */
const lightEdge = ({ shine }: Tools) => {
  const { x, y: z, width, depth } = CANOPY
  const out = 0.72
  for (let at = 1.5; at < width; at += 3.6)
    shine([x + at, 2.2, z + depth + out], FROST, 0.85, 4, {
      // Before the name, that is what is mirrored on the ground.
      isUnseen: at > NAME.from - 1 && at < NAME.to + 1,
    })
  for (let at = 2; at < depth; at += 4)
    shine([x + width + out, 2.2, z + at], FROST, 0.7, 4)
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
  lightDiner(tools, DINER, partOf("diner"))
  dressBunkhouse(tools, houseOf("bunkhouse"), partOf("bunkhouse"))
  dressWorkshop(tools, houseOf("workshop"), partOf("workshop"))
  // The station: a cold band round its canopy, and the bay
  lightEdge(tools)
  edgeCanopy(tools, CANOPY, partOf("canopy"))
  layOnCanopy(tools, CANOPY, partOf("canopy"))
  on("canopy", "south", [7.5, 3.86], [5.6, 0.6], {
    ...{ text: both("LAST GAS", "ÚLTIMA GASOLINA"), ink: "#ffffff" },
    ...{ board: "#c43a34", font: "wide", glow: 0.3 },
  })
  on("gasStation", "south", [4.8, 2.5], [4.4, 0.46], {
    ...{ text: both("SNACKS · MAPS · BAIT", "COMIDA · MAPAS · CEBO") },
    ...{ ink: "#ffffff", board: "#2f6fae", font: "plain", glow: 0.35 },
  })
  on("gasStation", "south", [13, 2.5], [3.6, 0.46], {
    ...{ text: both("GARAGE", "TALLER"), ink: "#23262e" },
    ...{ board: "#e0b43c", font: "wide", glow: 0.5 },
  })
  // Lamps under the canopy, cold and too bright, and gone where its roof ends. One is about to go.
  for (const px of [2.6, 7.5, 12.4])
    for (const pz of [1.8, 5.2])
      shine([CANOPY.x + px, 2.4, CANOPY.y + pz], FROST, 1.45, 4.4, {
        channel: px > 12 && pz < 2 ? "dying" : "steady",
      })
  // Red from its name, on the ground before it, and yellow from the garage's
  for (const px of [5.6, 9.4])
    shine([CANOPY.x + px, 2.3, CANOPY.y + 8.2], 0xff4a38, 0.5, 3.4)
  // It is what one sees in the water there, as large as it is: all in one, that fades to its ends.
  const half = (NAME.to - NAME.from) / 2
  for (let by = -half; by <= half; by += 0.4) {
    const power = 0.62 * (1 - 0.85 * (by / half) ** 2)
    shine(
      [CANOPY.x + NAME.from + half + by, 3.8, CANOPY.y + 7.4],
      ...([0xff5a44, power, 0] as const),
    )
  }
  const { x, y: z, depth } = STATION
  shine([x + 13, 1.9, z + depth + 0.7], 0xffb84a, 0.8, 3.2)
  // The shop, through its windows and its door
  for (const px of [1.8, 5, 7.6])
    shine([x + px, 1.5, z + depth + 0.8], SICKLY, 0.7, 3)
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

/** From post to post over the road, for the traffic light to hang by. */
const wireOverRoad = ({ m }: Tools) => {
  const reach = ROAD.depth / 2 + 1.2
  for (const z of [-reach, reach]) m.post([0, 0, z], 0.09, 5.5, P.iron)
  m.rod(
    [
      [0, 5.4, -reach],
      [0, HANGS, 0],
      [0, 5.4, reach],
    ],
    ...([0.025, P.dark, 4] as const),
  )
}

const dressing: Scenery["dressing"] = [
  // Its roof and its walls are as dark out of sight as the house is.
  ...[layOnDiner, dressDiner].map((dress) => ({
    ...{ x: DINER.x + DINER.width / 2, z: DINER.y + DINER.depth / 2 },
    make: (tools: Tools) => dress(tools, DINER, partOf("diner")),
  })),
  { ...LOT_AT, make: layOnLot },
  {
    ...{ x: STATION.x + STATION.width / 2, z: STATION.y + STATION.depth / 2 },
    make: (tools) => {
      layOnStation(tools, STATION, partOf("gasStation"))
      dressStation(tools, STATION, partOf("gasStation"))
      dressShop(tools, STATION, farOf("gasStation"))
      dressGarage(tools, STATION, farOf("gasStation"))
    },
  },
  { ...STATION_LOT_AT, make: layOnStationLot },
  ...fernsIn(ROADSIDE).map((spot) => ({
    ...{ x: spot.x, z: spot.z, make: (tools: Tools) => fern(tools, spot) },
  })),
  ...leftOnRoad(ROADSIDE).map((left) => ({
    ...{ x: left.x, z: left.z, make: (tools: Tools) => layOnRoad(tools, left) },
  })),
  { ...CROSSING, make: (t) => t.m.at(CROSSING, () => wireOverRoad(t)) },
  ...STOOLS.map((each) => moved(each, DINER_AT)).map(({ x, y }) => ({
    ...{ x, z: y },
    make: (tools: Tools) => tools.m.at({ x, z: y }, () => stool(tools)),
  })),
]

/** Between the trunks at the sides of the logging road, and behind the diner */
const MISTY = [
  { x: 57, y: 8, width: 19, depth: 40 },
  { x: 86, y: 6, width: 32, depth: 24 },
  { x: 8, y: 8, width: 17, depth: 40 },
]

export const ROADSIDE_SCENERY: Scenery = {
  ...{
    dressing,
    paint,
    dressHouses,
    createLife: (...[material, toolsOf, , lit]) =>
      createRoadsideLife(material, toolsOf, lit),
  },
  mistyWoods: MISTY,
  isWoodland: true,
  staysLit: new Set([
    "fuelPump",
    "canopyPost",
    "priceSign",
    "canopy",
    "campTent",
    "campfire",
    "carvedSign",
    "arrowSign",
  ] as const),
  createGlow: createRoadsideGlow,
}

/** The same, with what those who hold out in the diner have made of it. */
export const REFUGE_SCENERY: Scenery = {
  ...ROADSIDE_SCENERY,
  dressing: [
    ...dressing,
    {
      ...{ x: DINER.x + DINER.width / 2, z: DINER.y + DINER.depth / 2 },
      make: (tools) => dressRefuge(tools, DINER, farOf("diner")),
    },
  ],
}
