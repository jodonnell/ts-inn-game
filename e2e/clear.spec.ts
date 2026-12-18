import { daylightAt } from "@/src/render/daylight"
import { areaOf } from "@/src/render/areas"
import type { SpacePoint } from "@/src/render/space"
import { openingOf } from "@/src/render/wallThings"
import { CONFIG } from "@/src/sim/config"
import { PLAINEST } from "@/src/render/quality"
import { innWorld } from "@/src/sim/rooms"
import type { Guest } from "@/src/sim/state"
import type { Place, Rect } from "@/src/sim/world"
import { expect, test } from "@playwright/test"
import {
  ALL_LIGHT,
  contrastAround,
  DAWN,
  MIDDAY,
  momentAt,
  NIGHT,
  openEmptyPage,
  showInn,
} from "./helpers/innView"
import { getPicture } from "./helpers/newGame"

/*
 * What the game is about stands out from what is behind it at every hour: each
 * is drawn and then not, and the colours where it was are compared as eyes see
 * them. About 2 is the least one can tell apart side by side.
 */
const CLEAR = 12

const tile = CONFIG.unitsPerTile
const guestAt = (place: Place): Guest => ({
  ...{ id: "guest", place, plan: "stay", room: null, moved: false },
  ...{ looked: 0, wet: false, sinceMud: 0 },
})
const mudAt = ({ map, x, y }: Place) => {
  const { width, height } = CONFIG.mudPatch
  const corner = { x: x - width / 2, y: y - height / 2 }
  return { id: "mud", work: 0, map, ...corner, width, height }
}
const at = ({ x, y }: Place, up = 0): SpacePoint => ({
  ...{ x: x / tile, y: up, z: y / tile },
})

const spot = (map: string, x: number, y: number): Place => ({
  ...{ map, x: x * tile, y: y * tile },
})
const [bed, leak] = innWorld.maps["room-2"].fixtures
const inRoom = innWorld.guestRooms["room-2"].guestDestination
const inHallway = innWorld.desk
const guestSpots = {
  "room-2": spot("room-2", 11, 13),
  hallway: spot("hallway", 13, 9),
}
const mudSpots = {
  "room-2": spot("room-2", 9, 13),
  hallway: spot("hallway", 11, 8),
}
/** On the floor of the hallway, where the midday sun shines through a window. */
const inSun = () => {
  const { wall, from, to, bottom, top } = openingOf(
    innWorld.maps.hallway.windows[1],
  )
  const { shift } = daylightAt(MIDDAY * 60)
  const height = (bottom + top) / 2
  const x = (from + to) / 2 + shift.x * height
  return spot("hallway", x, wall + shift.z * height)
}
const { keySlot } = innWorld.guestRooms["room-1"]

const ROOMS = [
  {
    ...{ name: "room-2", place: inRoom },
    undone: [bed.id, leak.id],
    things: {
      "an unmade bed": middleOf(bed, 0.5),
      "a leak": middleOf(leak),
      mud: at(mudSpots["room-2"]),
      "a guest": at(guestSpots["room-2"], 0.6),
    },
  },
  {
    ...{ name: "hallway", place: inHallway },
    undone: [],
    things: {
      mud: at(mudSpots.hallway),
      "a guest": at(guestSpots.hallway, 0.6),
      "a key": middleOf(keySlot, 1),
    },
  },
] as const

function middleOf(rect: Rect, y = 0): SpacePoint {
  const { x, z, width, depth } = areaOf(rect, CONFIG)
  return { x: x + width / 2, y, z: z + depth / 2 }
}

for (const { name, place, undone, things } of ROOMS) {
  test(`what matters in the ${name} stands out at every hour`, async ({
    page,
  }) => {
    await openEmptyPage(page)
    const moments = [
      { hour: DAWN, quality: PLAINEST, mudSpot: mudSpots[name] },
      { hour: MIDDAY, quality: PLAINEST, mudSpot: mudSpots[name] },
      { hour: NIGHT, quality: PLAINEST, mudSpot: mudSpots[name] },
      // As players see it, with mud where it is hardest to see
      {
        ...{ hour: MIDDAY, quality: ALL_LIGHT },
        mudSpot: name === "hallway" ? inSun() : mudSpots[name],
      },
    ]
    for (const { hour, quality, mudSpot } of moments) {
      const here = momentAt(hour, place)
      const fixtures = (done: boolean) => ({
        ...here.fixtures,
        ...Object.fromEntries(undone.map((id) => [id, { done, work: 0 }])),
      })
      await showInn(
        page,
        {
          ...here,
          fixtures: fixtures(false),
          guests: [guestAt(guestSpots[name])],
          mud: [mudAt(mudSpot)],
        },
        quality,
      )
      const there = await getPicture(page)
      await showInn(
        page,
        {
          ...here,
          fixtures: fixtures(true),
          // With someone who isn't here
          keys: { ...here.keys, "room-1": { kind: "guest", id: "nobody" } },
        },
        quality,
      )
      const gone = await getPicture(page)
      for (const [thing, point] of Object.entries({
        ...things,
        mud: at(mudSpot),
      })) {
        const contrast = contrastAround(there, gone, place, point)
        expect
          .soft(contrast, `${thing} at ${hour}, quality ${quality}`)
          .toBeGreaterThan(CLEAR)
      }
    }
  })
}
