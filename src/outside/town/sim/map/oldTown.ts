import { BARS } from "./bars"
import { VAULTS } from "./finds"
import { GROUND, SIZE } from "./ground"
import { HOUSES } from "./houses"
import { INSIDE } from "./inside"
import { LAKESIDE } from "./oldLakeside"
import { PLACES } from "./places"
import type { Plan } from "./plan"
import { POSTS } from "./posts"
import { OUTSIDE } from "./things"

/** The old town, from the lake to the Grand Hotel. */
export const OLD_TOWN: Plan = {
  id: "old",
  size: SIZE,
  ground: GROUND,
  houses: HOUSES,
  things: [...OUTSIDE, ...INSIDE],
  places: PLACES,
  posts: POSTS,
  bars: BARS,
  vaults: VAULTS,
  always: {
    // The bakehouse
    "sack 64.4 55.8": "flour",
    // Where the film is shown from
    "shelf 76.6 42": "trophy",
    // The Grand Hotel's larder
    "cupboard 20 5.4": "painting",
    // The hardware shop
    "shelf 41.6 50.4": "burner",
  },
  // The chemist's stock, behind the shop
  whenNeeded: { "shelf 66.4 67.4": "medicine" },
  people: {
    ...{ armorer: { x: 44, y: 56 }, baker: { x: 59, y: 56 } },
    // At the fair
    sally: { x: 98.5, y: 19.5 },
    // In the school
    lyle: { x: 26, y: 52 },
    // At the station
    auguste: { x: 57.6, y: 21 },
    // In the Grand Hotel
    ramona: { x: 27.5, y: 21 },
  },
  lakeside: LAKESIDE.lakeside,
  solids: LAKESIDE.solids,
  water: LAKESIDE.water,
  door: LAKESIDE.door,
  starts: LAKESIDE.starts,
}
