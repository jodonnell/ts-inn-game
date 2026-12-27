import { expect, it } from "vitest"
import { HOME_LOOK } from "@/src/game/render/home"
import { FRONT_DOOR, INN_AT, WINGS } from "@/src/outside/town/sim/map/lakeside"
import { CONFIG } from "@/src/sim/config"
import { innWith, innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"

/* The inn as it stands outside is that of the game, though the outside doesn't know that one. */

const TILE = CONFIG.unitsPerTile
/** All that it can ever have */
const grown = innWith(Object.keys(innWorld.wings!))
/** Below the ground, or in the open */
const NOT_SEEN = [grown.cellar ?? "", "street"]
const east = grown.wings!["east-wing"]
const second = grown.wings!["second-floor"]
/** How far down the map the floor above is drawn, from what it stands over. */
const above =
  grown.rooms[second.hallway].floors[0].y -
  grown.rooms[east.hallway].floors[0].y
const downstairs = innWith(["east-wing"]).rooms
const isAbove = (id: string) =>
  !(id in downstairs) && grown.rooms[id].floors[0].y >= above
const rooms = Object.entries(grown.rooms)
  .filter(([id]) => !NOT_SEEN.includes(id))
  .map(([id, { floors }]) => ({
    ...{ id, isAbove: isAbove(id) },
    floors: floors.map(({ x, y, width, height }) => ({
      ...{ x: x / TILE, width: width / TILE, height: height / TILE },
      y: (isAbove(id) ? y - above : y) / TILE,
    })),
  }))
/** The stairs are drawn once for each floor that they lead to, but are the same flight. */
const isStairs = (id: string) => /stairs/.test(id)
const isIn = (wing: (typeof WINGS)[number], x: number, y: number) =>
  x >= wing.x - INN_AT.x &&
  x <= wing.x - INN_AT.x + wing.width &&
  y >= wing.y - INN_AT.y &&
  y <= wing.y - INN_AT.y + wing.depth

it("has room for every room of the inn, where it is in there", () => {
  expect(rooms.some((room) => room.isAbove)).toBe(true)
  for (const { id, floors, ...room } of rooms) {
    if (room.isAbove && isStairs(id)) continue
    const own = WINGS.filter(({ isUpstairs }) => !!isUpstairs === room.isAbove)
    for (const floor of floors)
      for (let y = floor.y + 0.5; y < floor.y + floor.height; y++)
        for (let x = floor.x + 0.5; x < floor.x + floor.width; x++)
          expect
            .soft(
              own.some((wing) => isIn(wing, x, y)),
              `${id} at ${x} ${y}`,
            )
            .toBe(true)
  }
})

const bought = { opensOn: 0 }
const start = createGame(innWorld, { seed: 1, players: ["ann"] })
const kitchen = { ...bought, menu: {} }
const open = { opensOn: 0, isOpen: true } as const
const wing = { "east-wing": open }
it.each<readonly [string, GameState, readonly string[]]>([
  ["nothing", start, []],
  ["the kitchen", { ...start, kitchen }, ["passage", "kitchen"]],
  ["the bar", { ...start, bar: bought }, ["passage", "bar"]],
  ["both", { ...start, kitchen, bar: bought }, ["passage", "kitchen", "bar"]],
  [
    "what only opens tomorrow",
    { ...start, kitchen: { ...kitchen, opensOn: 1 }, bar: { opensOn: 1 } },
    [],
  ],
  [
    "a wing that is being built",
    { ...start, wings: { "east-wing": bought } },
    [],
  ],
  ["the wing", { ...start, wings: wing }, ["east"]],
  [
    "a floor above it that is being built",
    { ...start, wings: { ...wing, "second-floor": bought } },
    ["east"],
  ],
  [
    "the floor above it",
    { ...start, wings: { ...wing, "second-floor": open } },
    ["east", "second"],
  ],
  [
    "everything",
    {
      ...{ ...start, kitchen, bar: bought },
      wings: { ...wing, "second-floor": open },
    },
    ["passage", "kitchen", "bar", "east", "second"],
  ],
])("goes no further than inside with %s bought", (_, state, has) => {
  /** What has to be bought for a room, if it isn't there from the first */
  const partOf = ({ id, isAbove }: (typeof rooms)[number]) =>
    isAbove || isStairs(id)
      ? "second"
      : id in innWorld.rooms
        ? ["passage", "kitchen", "bar"].find((each) => each === id)
        : "east"
  const isThere = (room: (typeof rooms)[number]) => {
    const part = partOf(room)
    return !part || has.includes(part)
  }
  const stands = WINGS.filter(
    ({ part }) => !part || HOME_LOOK.isBuilt(part, state),
  )
  const inside = rooms.filter(isThere)
  for (const room of rooms) {
    if (room.isAbove && isStairs(room.id)) continue
    for (const { x, y, width, height } of room.floors)
      expect
        .soft(
          stands.some(
            (each) =>
              !!each.isUpstairs === room.isAbove &&
              isIn(each, x + width / 2, y + height / 2),
          ),
          room.id,
        )
        .toBe(isThere(room))
  }
  // As far to the east as the rooms, with a wall about them
  const outer = Math.max(...stands.map(({ x, width }) => x + width)) - INN_AT.x
  const inner = Math.max(
    ...inside.flatMap(({ floors }) => floors.map(({ x, width }) => x + width)),
  )
  expect(outer - inner).toBeGreaterThanOrEqual(0)
  expect(outer - inner).toBeLessThanOrEqual(1)
})

it("has its front door where the lobby has it", () => {
  const { frontDoor } = innWorld.rooms.lobby
  expect(FRONT_DOOR.x - INN_AT.x).toBe(frontDoor!.x / TILE)
  expect(FRONT_DOOR.width).toBe(frontDoor!.width / TILE)
  // In the wall, which is above the floor that it leads to
  const floor = frontDoor!.y / TILE
  expect(FRONT_DOOR.y - INN_AT.y).toBeLessThan(floor)
  expect(FRONT_DOOR.y - INN_AT.y).toBeGreaterThan(floor - 1)
})
