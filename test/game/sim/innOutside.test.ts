import { expect, it } from "vitest"
import { HOME_LOOK } from "@/src/game/render/home"
import { FRONT_DOOR, INN_AT, WINGS } from "@/src/outside/town/sim/map/lakeside"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"

/* The inn as it stands outside is that of the game, though the outside doesn't know that one. */

const TILE = CONFIG.unitsPerTile
/** Below the ground, or in the open */
const NOT_SEEN = [innWorld.cellar ?? "", "street"]
const rooms = Object.entries(innWorld.rooms).filter(
  ([id]) => !NOT_SEEN.includes(id),
)

it("has room for every room of the inn, where it is in there", () => {
  for (const [id, { floors }] of rooms)
    for (const floor of floors)
      for (
        let y = floor.y / TILE + 0.5;
        y < (floor.y + floor.height) / TILE;
        y++
      )
        for (
          let x = floor.x / TILE + 0.5;
          x < (floor.x + floor.width) / TILE;
          x++
        ) {
          const at = { x: x + INN_AT.x, y: y + INN_AT.y }
          const isRoofed = WINGS.some(
            (wing) =>
              at.x >= wing.x &&
              at.x <= wing.x + wing.width &&
              at.y >= wing.y &&
              at.y <= wing.y + wing.depth,
          )
          expect.soft(isRoofed, `${id} at ${x} ${y}`).toBe(true)
        }
})

const bought = { opensOn: 0 }
const start = createGame(innWorld, { seed: 1, players: ["ann"] })
const kitchen = { ...bought, menu: {} }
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
])("goes no further than inside with %s bought", (_, state, open) => {
  const { passage, kitchen, bar } = innWorld
  const closed = [passage!, kitchen!, bar!].filter((id) => !open.includes(id))
  const stands = WINGS.filter(
    ({ part }) => !part || HOME_LOOK.isBuilt(part, state),
  )
  const inside = rooms.filter(([id]) => !closed.includes(id))
  const isOver = (wing: (typeof WINGS)[number], x: number, y: number) =>
    x > wing.x - INN_AT.x &&
    x < wing.x - INN_AT.x + wing.width &&
    y > wing.y - INN_AT.y &&
    y < wing.y - INN_AT.y + wing.depth
  const middles = (all: typeof rooms) =>
    all.flatMap(([, { floors }]) =>
      floors.map(({ x, y, width, height }) => ({
        ...{ x: (x + width / 2) / TILE, y: (y + height / 2) / TILE },
      })),
    )
  for (const { x, y } of middles(inside))
    expect(stands.some((wing) => isOver(wing, x, y))).toBe(true)
  for (const { x, y } of middles(rooms.filter(([id]) => closed.includes(id))))
    expect(stands.some((wing) => isOver(wing, x, y))).toBe(false)
  // As far to the east as the rooms, with a wall about them
  const outer = Math.max(...stands.map(({ x, width }) => x + width)) - INN_AT.x
  const inner = Math.max(
    ...inside.flatMap(([, { floors }]) =>
      floors.map(({ x, width }) => (x + width) / TILE),
    ),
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
