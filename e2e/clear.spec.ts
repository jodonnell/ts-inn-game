import { daylightAt, type Daylight } from "@/src/render/daylight"
import { areaOf } from "@/src/render/areas"
import { BIN_RIM, BIN_TOP, CAN_RIM, CAN_TOP } from "@/src/render/bins"
import type { SpacePoint } from "@/src/shared/render/space"
import { flashAt } from "@/src/shared/render/lightning"
import { inStorm } from "@/src/render/storm"
import { openingOf } from "@/src/render/windowsAndLamps"
import { CONFIG } from "@/src/sim/config"
import { PLAINEST } from "@/src/shared/render/quality"
import { quietInn as innWorld } from "../test/quietInn"
import { innWorld as drawnInn } from "@/src/sim/rooms"
import { minuteOfDayAt } from "@/src/sim/clock"
import type { GameState, Guest } from "@/src/sim/state"
import { strikesOf } from "@/src/sim/storm"
import {
  isOverlapping,
  type Litter,
  type Place,
  type Rect,
} from "@/src/sim/world"
import { expect } from "@playwright/test"
import { test } from "./helpers/drawing"
import {
  ALL_LIGHT,
  BEHIND_DESK,
  BY_HALLWAY_WINDOW,
  contrastAround,
  inGlassOf,
  DAWN,
  getDrawing,
  lookIn,
  MIDDAY,
  momentAt,
  NIGHT,
  openEmptyPage,
  showInn,
  stepAt,
  STORMY_NIGHT,
} from "./helpers/innView"
import { spotIn } from "./helpers/newGame"
import { allDone } from "../test/sim/allDone"

/*
 * What the game is about stands out from what is behind it at every hour: each
 * is drawn and then not, and the colours where it was are compared as eyes see
 * them. About 2 is the least one can tell apart side by side.
 */
const CLEAR = 12
/** Small things need more, above all in the dark. */
const CLEAR_SMALL = 30
/** Also at the peak of a flash of lightning, which whitens all for an instant. */
const CLEAR_SMALL_IN_FLASH = 25
const LARGER = ["towels", "pillow"]

/** How light the face of a guest is at least, of 255. */
const CLEAR_FACE = 75

/**
 * How far mud is looked at from its middle, in pixels. Any further and it would
 * cover some of the gold on the runner too, which even teal mud differs from.
 */
const MUD_REACH = 4

const tile = CONFIG.unitsPerTile
const guestAt = (place: Place): Guest => ({
  ...{
    id: "guest",
    look: 0,
    personality: "ordinary",
    cameOn: 0,
    checksOut: 1,
    trait: "ordinary",
    purpose: "rest",
    tired: { level: 0, at: 0, isFalling: false, rises: 60, falls: 170 },
    restless: { level: 0, at: 0, rises: 200 },
    unanswered: 0,
  },
  ...{ place, plan: "stay", room: null, moved: false },
  ...{ looked: 0, wet: false, sinceMud: 0 },
  ...{ asked: false, wrong: null, waited: null },
})
const mudAt = ({ x, y }: Place, id = "mud") => {
  const { width, height } = CONFIG.mudPatch
  const corner = { x: x - width / 2, y: y - height / 2 }
  return { id, work: 0, ...corner, width, height }
}
const at = ({ x, y }: Place, up = 0): SpacePoint => ({
  ...{ x: x / tile, y: up, z: y / tile },
})

const spot = spotIn
const [bed] = innWorld.rooms["room-1"].fixtures

/** All that can lie there, each in a place that is free, though not always its own. */
const { litter: canLie } = innWorld.rooms["room-1"]
const places = canLie.flatMap(({ landsAt = [] }) => landsAt)
const litter = canLie.reduce<Litter[]>((laid, thing) => {
  const free = places
    .map((place) => ({ ...thing, ...place }))
    .find((each) => laid.every((other) => !isOverlapping(each, other)))
  if (!free) throw new Error(`No place is left for ${thing.id}`)
  return [...laid, free]
}, [])
const SMALL = litter
  .filter(({ kind }) => !LARGER.includes(kind))
  .map(({ kind }) => `the ${kind}`)
const inRoom = innWorld.guestRooms["room-1"].guestDestination
const guestSpots: Record<string, Place> = {
  "room-1": spot("room-1", 10.3, 11.2),
  hallway: spot("hallway", 13, 9),
  lobby: innWorld.desk,
}
const mudSpots: Record<string, Place> = {
  "room-1": spot("room-1", 9, 13),
  // On the runner, between two medallions, where the guest hides none of it
  hallway: spot("hallway", 10.475, 8),
  // On the way from the desk to the hallway
  lobby: spot("lobby", 3.6, 9.6),
}
const onBoards = spot("hallway", 9.5, 9.15)
/** Between two flowers of the carpet to the desk, and at the front door. */
const onCarpet = spot("lobby", 7.6, 8.6)
const onDoormat = spot("lobby", 12, 4.7)
/** The peak of the first flash of the storm, which is a near one. */
const FLASH = strikesOf()[0].step + 3
const flashLight = () => {
  const flash = flashAt(strikesOf(), FLASH, false)
  return inStorm(daylightAt(minuteOfDayAt(FLASH)), 1, flash)
}
/**
 * On the floor of the hallway, where this light shines through its window. The
 * light falls south, and through the far end of the window it falls on the
 * floor just behind the front wall, which hides it: so through the near end.
 */
const inLight = ({ shift }: Daylight) => {
  const window = openingOf(innWorld.rooms.hallway.windows[0])
  const { bottom, top } = window
  const height = (bottom + top) / 2
  const { x, z } = inGlassOf(window, 0.15, 0)
  return { x: (x + shift.x * height) * tile, y: (z + shift.z * height) * tile }
}
const keySlotOf = (room: string) => innWorld.guestRooms[room].keySlot
const keySlot = keySlotOf("room-3")

const ROOMS = [
  {
    ...{ name: "room-1", place: inRoom },
    undone: [bed.id],
    things: {
      "an unmade bed": middleOf(bed, 0.5),
      ...Object.fromEntries(
        litter.map((thing) => [`the ${thing.kind}`, middleOf(thing, 0.1)]),
      ),
      mud: at(mudSpots["room-1"]),
      "a guest": at(guestSpots["room-1"], 0.6),
    },
  },
  {
    ...{ name: "hallway", place: BY_HALLWAY_WINDOW },
    undone: [],
    things: {
      mud: at(mudSpots.hallway),
      "mud beside the runner": at(onBoards),
      "a guest": at(guestSpots.hallway, 0.6),
    },
  },
  {
    ...{ name: "lobby", place: BEHIND_DESK },
    undone: [],
    things: {
      mud: at(mudSpots.lobby),
      "mud on the carpet": at(onCarpet),
      "mud on the doormat": at(onDoormat),
      // Over the desk that they stand behind
      "a guest": at(guestSpots.lobby, 1),
      "a key": middleOf(keySlot, 1),
    },
  },
] as const

function middleOf(rect: Rect, y = 0): SpacePoint {
  const { x, z, width, depth } = areaOf(rect, CONFIG)
  return { x: x + width / 2, y, z: z + depth / 2 }
}

for (const { name, place, undone, things } of ROOMS) {
  test(`what matters in the ${name} stands out at every hour @draws`, async ({
    page,
  }) => {
    await openEmptyPage(page)
    const moments: {
      hour: number
      quality: number
      mudSpot: Place
      step?: number
    }[] = [
      { hour: DAWN, quality: PLAINEST, mudSpot: mudSpots[name] },
      { hour: STORMY_NIGHT, quality: PLAINEST, mudSpot: mudSpots[name] },
      { hour: MIDDAY, quality: PLAINEST, mudSpot: mudSpots[name] },
      { hour: NIGHT, quality: PLAINEST, mudSpot: mudSpots[name] },
      // As players see it, with mud where it is hardest to see
      {
        ...{ hour: MIDDAY, quality: ALL_LIGHT },
        mudSpot:
          name === "hallway"
            ? inLight(daylightAt(minuteOfDayAt(stepAt(MIDDAY))))
            : mudSpots[name],
      },
      {
        ...{ hour: DAWN, quality: ALL_LIGHT, step: FLASH },
        mudSpot: name === "hallway" ? inLight(flashLight()) : mudSpots[name],
      },
    ]
    for (const { hour, quality, mudSpot, step = stepAt(hour) } of moments) {
      const here = momentAt(hour, place, { step })
      const fixtures = (done: boolean) => ({
        ...here.fixtures,
        ...Object.fromEntries(undone.map((id) => [id, { done, work: 0 }])),
      })
      await showInn(
        page,
        {
          ...here,
          fixtures: fixtures(false),
          // As its guest may leave it
          litter: {
            ...here.litter,
            ...Object.fromEntries(
              litter.map(({ id, x, y }) => [id, { kind: "floor", x, y }]),
            ),
          },
          guests: [guestAt(guestSpots[name])],
          mud: [mudSpot, onBoards, onCarpet, onDoormat].map((each, i) =>
            mudAt(each, `mud-${i}`),
          ),
        },
        quality,
      )
      const there = await getDrawing(page)
      const { x, z } = at(guestSpots[name])
      // Beside the nose, as they look south
      const cheek = lookIn(there, place).at({
        x: x + 0.08,
        y: 1.04,
        z: z + 0.27,
      })
      expect
        .soft(
          cheek.light,
          `the guest's face at ${hour} (step ${step}), quality ${quality}`,
        )
        .toBeGreaterThan(CLEAR_FACE)
      await showInn(
        page,
        {
          ...here,
          fixtures: fixtures(true),
          litter: Object.fromEntries(
            Object.keys(here.litter).map((id) => [id, { kind: "putAway" }]),
          ),
          // With someone who isn't here
          keys: { ...here.keys, "room-3": { kind: "guest", id: "nobody" } },
        },
        quality,
      )
      const gone = await getDrawing(page)
      const clearSmall = step === FLASH ? CLEAR_SMALL_IN_FLASH : CLEAR_SMALL
      for (const [thing, point] of Object.entries({
        ...things,
        mud: at(mudSpot),
      })) {
        const reach = thing.startsWith("mud") ? MUD_REACH : undefined
        const contrast = contrastAround(there, gone, place, point, reach)
        expect
          .soft(
            contrast,
            `${thing} at ${hour} (step ${step}), quality ${quality}`,
          )
          .toBeGreaterThan(SMALL.includes(thing) ? clearSmall : CLEAR)
      }
    }
  })
}

const [street, { dumpster }] = Object.entries(innWorld.rooms).find(
  ([, room]) => room.dumpster,
)!
const [closet, { can }] = Object.entries(innWorld.rooms).find(
  ([, room]) => room.can,
)!
const inHand = { kind: "carried", by: "ann" } as const
/** The pillow and the bed of the inn as it is drawn, where they belong together. */
const [pillowRoom, { litter: withPillow, fixtures }] = Object.entries(
  drawnInn.rooms,
).find(([, room]) => room.litter.some(({ kind }) => kind === "pillow"))!
const pillow = withPillow.find(({ kind }) => kind === "pillow")!
const itsBed = fixtures.find(({ type }) => type === "bed")!
const bottle = litter.find(({ kind }) => kind === "bottle")!
/** How far from the edge of a thing its line is looked at, in pixels. */
const LINE_REACH = 6
const GOALS: readonly Readonly<{
  thing: string
  place: Place
  held: Pick<GameState, "litter"> | Pick<GameState, "bags">
  /** Where its line is */
  edge: SpacePoint
}>[] = [
  {
    ...{ thing: "the bed for a pillow", edge: cornerOf(itsBed) },
    place: innWorld.guestRooms[pillowRoom].guestDestination,
    held: { litter: { [pillow.id]: inHand } },
  },
  {
    ...{ thing: "the bin for a bottle", place: inRoom },
    edge: rimOf(innWorld.rooms["room-1"].bin!),
    held: { litter: { [bottle.id]: inHand } },
  },
  {
    ...{ thing: "the big bin for a bag", edge: cornerOf(dumpster!) },
    place: middleOfFloor(street),
    held: { bags: { "bag-room-1-1": inHand } },
  },
  {
    ...{ thing: "the big can for a bag", place: middleOfFloor(closet) },
    edge: rimOf(can!, CAN_RIM, CAN_TOP),
    held: { bags: { "bag-room-1-1": inHand } },
  },
]

/** Its corner nearest to the camera, on the floor. */
function cornerOf(rect: Rect): SpacePoint {
  const { x, z, width, depth } = areaOf(rect, CONFIG)
  return { x: x + width, y: 0, z: z + depth }
}

/** The right end of the rim of a can, as the camera sees it. */
function rimOf(bin: Rect, height = BIN_RIM, radius = BIN_TOP): SpacePoint {
  const { x, y, z } = middleOf(bin, height)
  return { x: x + radius * Math.SQRT1_2, y, z: z - radius * Math.SQRT1_2 }
}

function middleOfFloor(room: string): Place {
  const { x, y, width, height } = innWorld.rooms[room].floors[0]
  return { x: x + width / 2, y: y + height / 2 }
}

test("where what one holds goes stands out at every hour @draws", async ({
  page,
}) => {
  await openEmptyPage(page)
  for (const quality of [PLAINEST, ALL_LIGHT]) {
    for (const hour of [DAWN, MIDDAY, NIGHT]) {
      for (const { thing, place, held, edge } of GOALS) {
        const empty = momentAt(hour, place)
        const putAway = Object.fromEntries(
          Object.keys(empty.litter).map((id) => [id, { kind: "putAway" }]),
        ) as GameState["litter"]
        // With nothing left to do, as that has such a line too
        const tidy: GameState = {
          ...{ ...empty, litter: putAway },
          fixtures: allDone(empty.fixtures),
          bins: Object.fromEntries(
            Object.keys(empty.bins).map((room) => [room, 0]),
          ),
        }
        await showInn(page, tidy, quality)
        const before = await getDrawing(page)
        const holding = {
          ...{ ...tidy, ...held },
          litter: { ...putAway, ...("litter" in held && held.litter) },
        }
        await showInn(page, holding, quality)
        const marked = await getDrawing(page)
        const contrast = contrastAround(marked, before, place, edge, LINE_REACH)
        expect
          .soft(contrast, `${thing} at ${hour}, quality ${quality}`)
          .toBeGreaterThan(CLEAR)
      }
    }
  }
})
