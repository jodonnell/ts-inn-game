/*
 * What the map of the town is made of. All of it is in tiles, from the map's north-west
 * corner: x goes east and y south. `town.ts` makes from it what the rules go by.
 */

export type Side = "north" | "east" | "south" | "west"

/** A piece of the map: its north-west corner, and how far it goes. */
export type Piece = Readonly<{
  x: number
  y: number
  width: number
  depth: number
}>

export type GroundKind =
  | "grass"
  | "earth"
  | "cobbles"
  | "asphalt"
  | "slabs"
  | "gravel"
  | "boards"
  | "tiles"
  | "carpet"
  | "water"
  /** The floor of a forest */
  | "moss"

export type PlaceId =
  | "inn"
  | "highway"
  | "westWoods"
  | "eastWoods"
  | "cemetery"
  | "park"
  | "fair"
  | "lane"
  /** Of the town in the woods */
  | ("ambulance" | "loggers" | "bunkhouse")
  | ("millRoad" | "pumps" | "scrapyard" | "forest" | "camp" | "gasStation")
  | ("diner" | "dinerKitchen" | "dinerAlley" | "dinerLot" | "workshop")

/** From nothing to fear, at the inn's door, on. */
export type Danger = 0 | 1 | 2 | 3 | 4

export type Place = Readonly<{
  id: PlaceId
  area: Piece
  danger: Danger
  /** Where one stands to be there. */
  at: Readonly<{ x: number; y: number }>
}>

/** A door, or a window, in an outer wall: so far along it from its north or west end. */
export type Opening = Readonly<{
  side: Side
  at: number
  wide: number
  is: "door" | "window"
}>

/** A wall in a house, from its north or west end on, with ways through it. */
export type InnerWall = Readonly<{
  x: number
  y: number
  long: number
  runs: "east" | "south"
  /** Each so far from its beginning, and so wide. */
  gaps: readonly (readonly [at: number, wide: number])[]
}>

export type HouseId =
  "diner" | "gasStation" | "canopy" | "workshop" | "bunkhouse"

export type House = Piece &
  Readonly<{
    id: HouseId
    /** It is only a roof on posts. */
    isRoof?: true
    openings: readonly Opening[]
    walls?: readonly InnerWall[]
    floor?: GroundKind
  }>

/** What stands about. Those in `LOW` are shot over, and stop only who walks. */
export const LOW = [
  ...(["stump", "log"] as const),
  ...(["bench", "bin", "fence", "lowWall"] as const),
  ...(["longTable", "suitcases", "gravestone", "tomb"] as const),
  ...(["neonSign", "flowerbed"] as const),
  ...(["table", "sofa", "sack", "barrow", "hole"] as const),
  ...(["seesaw", "sandpit", "roundabout", "tyres", "cot"] as const),
  ...(["trolley", "pram", "picnic"] as const),
  // Of the town along the highway
  ...(["lunchCounter", "pies", "hatch", "prep", "boothTable"] as const),
  ...(["shopCounter", "lift", "iceBox", "barrier"] as const),
  ...(["campfire", "stretcher", "rainBarrel"] as const),
  // Of those who hold out in the diner
  ...(["fireBarrel", "bedroll", "crateSeat", "droneDesk"] as const),
  ...(["toolBench"] as const),
] as const
export const TALL = [
  ...(["lamp", "tree", "postbox", "booth", "kiosk", "car", "van"] as const),
  ...(["bus", "crates", "barrels", "stall", "statue"] as const),
  ...([
    "woods",
    "pine",
    "pole",
    "lotLamp",
    "mausoleum",
    "post",
    "slide",
  ] as const),
  ...(["carousel", "tent", "campTent", "caravan", "swingboat"] as const),
  ...(["shelf", "oven"] as const),
  ...(["piano", "wardrobe"] as const),
  ...(["machine"] as const),
  ...(["barricade"] as const),
  ...(["cupboard", "fridge", "till", "generator"] as const),
  // Of the town along the highway
  ...(["boothBack", "jukebox", "grill", "workbench", "dumpster"] as const),
  ...(["fuelPump", "canopyPost", "dinerSign", "priceSign"] as const),
  ...(["billboard", "streetlight", "ambulance"] as const),
  ...(["trailer", "truckCab", "patrolCar"] as const),
  ...(["logPile", "logTrailer", "carvedSign", "arrowSign"] as const),
  // Of those who hold out in the diner
  ...(["airMachine", "storeShelf"] as const),
] as const
export type ThingKind = (typeof LOW)[number] | (typeof TALL)[number]

/** Something that stands there, and which way its front looks. */
export type TownThing = Piece & Readonly<{ kind: ThingKind; faces: Side }>
