import type {
  House,
  ThingKind,
  TownThing,
} from "@/src/outside/town/sim/map/kinds"
import { isInPiece } from "@/src/outside/town/sim/map/places"
import { BIG_THINGS } from "./bigThings"
import { TURNS, type Tools } from "./building"
import { lampPost } from "./dressing"
import { HOUSE_THINGS } from "./houseThings"
import { ROADSIDE_THINGS } from "./roadsideThings"
import { LAKESIDE_MAKES } from "./lakesideThings"
import { IN_YARD } from "./scrapyard"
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
  ROADSIDE_THINGS[kind]

/** Right behind the station, where what is left there won't be fetched. */
const isInYard = ({ x, y }: TownThing, houses: readonly House[]) =>
  houses.some(
    (each) =>
      each.id === "gasStation" &&
      x > each.x - 1 &&
      x < each.x + each.width + 2 &&
      y < each.y - 2 &&
      y > each.y - 6,
  )
const YARD: Partial<Record<ThingKind, Make>> = IN_YARD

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
    (isInYard(thing, houses) ? YARD[kind] : undefined) ??
    makerOf(kind, house !== undefined)
  if (!make) return
  const isAcross = faces === "east" || faces === "west"
  const [w, d] = isAcross ? [depth, width] : [width, depth]
  tools.m.at({ x: cx, z: cz, turn: TURNS[faces] }, () =>
    make(tools, w, d, seed, house),
  )
}
