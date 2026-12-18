import { CONFIG } from "@/src/sim/config"
import type { Place, Rect, RoomMap, World } from "@/src/sim/world"
import { flatten, type View, type WindowSize } from "./camera"
import { toSpace } from "./space"

/** How tall the walls at the back of a room stand, in tiles. */
export const WALL_HEIGHT = 2

/**
 * How many tiles across the screen a window shows at least, whatever its shape.
 * Every room of the inn fits a 16:9 window whole.
 */
const SHOWN = { width: 18, height: 15 }

/** How many tiles across the screen are left free around a room. */
const MARGIN = 0.5

/** The part of a map its walls take up: the rest of it is unused. */
const builtPart = ({ walls }: RoomMap): Rect => {
  const x = Math.min(...walls.map((wall) => wall.x))
  const y = Math.min(...walls.map((wall) => wall.y))
  return {
    x,
    y,
    width: Math.max(...walls.map((wall) => wall.x + wall.width)) - x,
    height: Math.max(...walls.map((wall) => wall.y + wall.height)) - y,
  }
}

/**
 * The middle of a window that shows `shown` tiles, along one axis: as near to
 * `wanted` as it can be without going past the ends of the room, or the middle
 * of the room if that fits.
 */
const middleOf = (wanted: number, shown: number, start: number, end: number) =>
  end - start <= shown
    ? (start + end) / 2
    : Math.min(Math.max(wanted, start + shown / 2), end - shown / 2)

/**
 * What a player sees in their window, from where they are drawn: the room they
 * are in, whole if it fits and otherwise following them up to its edges. It
 * depends on nothing before, so going through a door cuts to the new room.
 */
export const viewFrom = (
  world: World,
  place: Place,
  window: WindowSize,
  config = CONFIG,
): View => {
  // A minimised window can have no size, which would leave nothing to divide by.
  const width = Math.max(1, window.width)
  const height = Math.max(1, window.height)
  const pixelsPerTile = Math.min(width / SHOWN.width, height / SHOWN.height)
  const room = builtPart(world.maps[place.map])
  const corner = (x: number, y: number, up = 0) =>
    flatten(toSpace({ x, y }, up, config))
  const east = room.x + room.width
  const south = room.y + room.height
  const player = corner(place.x, place.y)
  return {
    width,
    height,
    pixelsPerTile,
    centre: {
      x: middleOf(
        player.x,
        width / pixelsPerTile,
        corner(room.x, south).x - MARGIN,
        corner(east, room.y).x + MARGIN,
      ),
      y: middleOf(
        player.y,
        height / pixelsPerTile,
        corner(room.x, room.y, WALL_HEIGHT).y - MARGIN,
        corner(east, south).y + MARGIN,
      ),
    },
  }
}
