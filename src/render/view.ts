import { CONFIG, type Config } from "@/src/sim/config"
import {
  roomAt,
  type Place,
  type Rect,
  type RoomMap,
  type World,
} from "@/src/sim/world"
import { flatten, type View, type WindowSize } from "./camera"
import { toSpace } from "./space"

/** How tall the walls at the back of a room stand, in tiles. */
export const WALL_HEIGHT = 2

/** How thick the walls around a room are drawn, in tiles. */
export const WALL_THICKNESS = 0.28

/**
 * How many tiles across the screen a window shows at least, whatever its shape.
 * All rooms of the inn just fit a 16:9 or 16:10 window whole.
 */
const SHOWN = { width: 14.4, height: 12 }

/** How many tiles across the screen are left free around a room. */
const MARGIN = 0.5

/** The part of a map that is drawn: its floors, and the walls around them. */
const drawnPart = ({ floors }: RoomMap, { unitsPerTile }: Config): Rect => {
  const edge = WALL_THICKNESS * unitsPerTile
  const x = Math.min(...floors.map((floor) => floor.x)) - edge
  const y = Math.min(...floors.map((floor) => floor.y)) - edge
  return {
    x,
    y,
    width: Math.max(...floors.map((floor) => floor.x + floor.width)) + edge - x,
    height:
      Math.max(...floors.map((floor) => floor.y + floor.height)) + edge - y,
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
 * depends on nothing before: see `createGlide` for going into another room.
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
  const room = drawnPart(world.rooms[roomAt(world, place)], config)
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

/** How long the camera takes to go from one room to the next. */
export const GLIDE_SECONDS = 0.5

const ease = (share: number) => share * share * (3 - 2 * share)

/**
 * Has the view glide from one room to the next, easing in and out, rather than
 * cut. In a room it follows at once. With reduced motion it cuts. `seconds` is
 * any clock that goes on.
 */
export const createGlide = () => {
  let room: string | undefined
  let shown: View["centre"] | undefined
  let from: Readonly<{ centre: View["centre"]; since: number }> | null = null
  return (view: View, map: string, seconds: number, cut = false): View => {
    if (map !== room && room !== undefined && shown && !cut) {
      from = { centre: shown, since: seconds }
    }
    room = map
    const share = from ? (seconds - from.since) / GLIDE_SECONDS : 1
    if (!from || share >= 1 || cut) {
      from = null
      shown = view.centre
      return view
    }
    const along = ease(Math.max(0, share))
    const { x, y } = from.centre
    shown = {
      x: x + (view.centre.x - x) * along,
      y: y + (view.centre.y - y) * along,
    }
    return { ...view, centre: shown }
  }
}
