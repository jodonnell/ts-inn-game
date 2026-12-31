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
  | "innStreet"
  | "highway"
  | "westWoods"
  | "eastWoods"
  | "square"
  | "bakery"
  | "chemist"
  | "wash"
  | "undertaker"
  | "hardware"
  | "church"
  | "cemetery"
  | "park"
  | "lido"
  | "petrol"
  | "school"
  | "cinema"
  | "station"
  | "fair"
  | "hotel"
  | "longStreet"
  | "row"
  | "lane"
  | "fairLane"
  | "churchLane"
  | "avenue"
  /** Of the town in the woods */
  | ("ambulance" | "loggers" | "bunkhouse")
  | ("millRoad" | "pumps" | "scrapyard" | "forest" | "camp" | "gasStation")
  | ("diner" | "dinerKitchen" | "dinerAlley" | "dinerLot" | "workshop")

/** From nothing to fear, at the inn's door, to the Grand Hotel. */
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
  | "boardingHouse"
  | "bakery"
  | "chemist"
  | "wash"
  | "hardware"
  | "church"
  | "school"
  | "cinema"
  | "petrol"
  | "station"
  | "hotel"
  | "undertaker"
  | "narrowHouse"
  | "schoolHouse"
  | "greenHouse"
  | "pinkHouse"
  | "northVilla"
  | "southVilla"
  /** Of the town along the highway */
  | ("diner" | "gasStation" | "canopy" | "workshop" | "bunkhouse")

export type House = Piece &
  Readonly<{
    id: HouseId
    /** Nobody gets in. */
    isShut?: true
    /** It is only a roof on posts. */
    isRoof?: true
    openings: readonly Opening[]
    walls?: readonly InnerWall[]
    floor?: GroundKind
  }>

/** What stands about. Those in `LOW` are shot over, and stop only who walks. */
export const LOW = [
  ...(["stump", "log"] as const),
  ...(["bench", "bin", "hedge", "fence", "railing", "lowWall"] as const),
  ...(["fountain", "longTable", "suitcases", "gravestone", "tomb"] as const),
  ...(["lounger", "pool", "neonSign", "flowerbed", "pew", "seats"] as const),
  ...(["table", "bed", "sofa", "sack", "barrow", "hole", "rails"] as const),
  ...(["seesaw", "sandpit", "roundabout", "tyres", "cot"] as const),
  ...([
    "basket",
    "trolley",
    "pram",
    "coffin",
    "pump",
    "musicStands",
    "picnic",
  ] as const),
  // Of the town along the highway
  ...(["lunchCounter", "pies", "hatch", "prep", "boothTable"] as const),
  ...(["shopCounter", "lift", "iceBox", "barrier"] as const),
  ...(["campfire", "stretcher", "rainBarrel"] as const),
  // Of those who hold out in the diner
  ...(["fireBarrel", "bedroll", "crateSeat", "droneDesk"] as const),
] as const
export const TALL = [
  ...(["lamp", "tree", "postbox", "booth", "kiosk", "car", "van"] as const),
  ...(["bus", "train", "crates", "barrels", "stall", "statue"] as const),
  ...([
    "woods",
    "pine",
    "pole",
    "lotLamp",
    "shed",
    "mausoleum",
    "post",
    "pillar",
    "slide",
  ] as const),
  ...([
    "wheel",
    "carousel",
    "tent",
    "campTent",
    "caravan",
    "swingboat",
  ] as const),
  ...(["counter", "shelf", "oven", "washer", "dryer", "desk"] as const),
  ...(["altar", "organ", "font", "bookcase", "piano", "wardrobe"] as const),
  ...(["reception", "stairs", "machine", "popcorn", "screen"] as const),
  ...(["ladder", "boards", "barricade", "ticketGate", "board"] as const),
  ...([
    "cupboard",
    "fridge",
    "till",
    "generator",
    "deckchairHouse",
    "bandstandPost",
    "cage",
  ] as const),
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

/** A door or a way that is shut on some nights only. */
export type Bar = Readonly<{
  id: string
  thing: TownThing
  /** Of those with the same, at most one is shut in a night. */
  either: string
}>
