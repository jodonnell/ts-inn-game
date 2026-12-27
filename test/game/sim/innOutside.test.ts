import { expect, it } from "vitest"
import { FRONT_DOOR, INN_AT, WINGS } from "@/src/outside/town/sim/map/lakeside"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"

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

it("has its front door where the lobby has it", () => {
  const { frontDoor } = innWorld.rooms.lobby
  expect(FRONT_DOOR.x - INN_AT.x).toBe(frontDoor!.x / TILE)
  expect(FRONT_DOOR.width).toBe(frontDoor!.width / TILE)
  // In the wall, which is above the floor that it leads to
  const floor = frontDoor!.y / TILE
  expect(FRONT_DOOR.y - INN_AT.y).toBeLessThan(floor)
  expect(FRONT_DOOR.y - INN_AT.y).toBeGreaterThan(floor - 1)
})
