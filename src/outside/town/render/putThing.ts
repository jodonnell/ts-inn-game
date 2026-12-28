import type {
  House,
  HouseId,
  ThingKind,
  TownThing,
} from "@/src/outside/town/sim/map/kinds"
import { isInPiece } from "@/src/outside/town/sim/map/places"
import { BIG_THINGS } from "./bigThings"
import { TURNS, type Tools } from "./building"
import { lampPost } from "./dressing"
import { HOUSE_THINGS } from "./houseThings"
import { REFUGE_THINGS } from "./refugeThings"
import { ROADSIDE_THINGS } from "./roadsideThings"
import { LAKESIDE_MAKES } from "./lakesideThings"
import { IN_YARD } from "./scrapyard"
import { BEFORE_WALLS } from "./stationFront"
import { IN_GARAGE } from "./stationGarage"
import { IN_SHOP } from "./stationShop"
import { seedOf } from "./trees"
import { STREET, type Make } from "./streetThings"

/** Some look otherwise in a house: a counter there isn't a stall. */
export const makerOf = (
  kind: ThingKind,
  isInHouse: boolean,
): Make | undefined =>
  (isInHouse ? HOUSE_THINGS[kind] : undefined) ??
  STREET[kind] ??
  LAKESIDE_MAKES[kind] ??
  BIG_THINGS[kind] ??
  HOUSE_THINGS[kind] ??
  ROADSIDE_THINGS[kind] ??
  REFUGE_THINGS[kind]

type Makes = Partial<Record<ThingKind, Make>>
const [YARD, FRONT]: readonly Makes[] = [IN_YARD, BEFORE_WALLS]
const STATION: Makes = { ...IN_SHOP, ...IN_GARAGE }

/** At the station everything looks as it does nowhere else. */
const atStation = (
  { kind, x, y }: TownThing,
  houses: readonly House[],
  house: HouseId | undefined,
): Make | undefined => {
  if (house === "gasStation") return STATION[kind]
  const station = houses.find(({ id }) => id === "gasStation")
  if (house || !station) return undefined
  if (x < station.x - 1 || x > station.x + station.width + 2) return undefined
  // Right behind it, where what is left there won't be fetched, and right before it
  const [behind, before] = [station.y - y, y - station.y - station.depth]
  if (behind > 2 && behind < 6) return YARD[kind]
  return before >= 0 && before < 1 ? FRONT[kind] : undefined
}

/** Puts together what stands somewhere, as it looks there. */
export const putThing = (
  tools: Tools,
  thing: TownThing,
  houses: readonly House[],
) => {
  const { kind, x, y, width, depth, faces } = thing
  const [cx, cz] = [x + width / 2, y + depth / 2]
  const seed = seedOf(thing)
  if (kind === "lamp")
    return tools.m.at({ x: cx, z: cz }, () => lampPost(tools, cx, cz, seed))
  const house = houses.find(
    (each) => !each.isRoof && isInPiece(each, { x: cx, y: cz }),
  )?.id
  const make =
    atStation(thing, houses, house) ?? makerOf(kind, house !== undefined)
  if (!make) return
  const isAcross = faces === "east" || faces === "west"
  const [w, d] = isAcross ? [depth, width] : [width, depth]
  tools.m.at({ x: cx, z: cz, turn: TURNS[faces] }, () =>
    make(tools, w, d, seed, house),
  )
}
