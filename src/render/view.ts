import { CONFIG, type Config } from "@/src/sim/config"
import { cutSince } from "@/src/sim/power"
import type { GameState } from "@/src/sim/state"
import { openedAt } from "@/src/sim/wind"
import {
  roomAt,
  type Place,
  type Rect,
  type RoomMap,
  type World,
} from "@/src/sim/world"
import {
  flatten,
  type ScreenPoint,
  type View,
  type WindowSize,
} from "@/src/shared/render/camera"
import { toSpace } from "@/src/shared/render/space"
import { depthOf, heightInView } from "./stairs"
import { WALL_HEIGHT, WALL_THICKNESS } from "./wallSize"

export { WALL_HEIGHT, WALL_THICKNESS }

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
 * `zoom` is how many times as large as usual everything is.
 */
export const viewFrom = (
  world: World,
  place: Place,
  window: WindowSize,
  zoom = 1,
  config = CONFIG,
): View => {
  // A minimised window can have no size, which would leave nothing to divide by.
  const width = Math.max(1, window.width)
  const height = Math.max(1, window.height)
  const pixelsPerTile =
    zoom * Math.min(width / SHOWN.width, height / SHOWN.height)
  const map = world.rooms[roomAt(world, place)]
  const room = drawnPart(map, config)
  const floor = -depthOf(map, config)
  const corner = (x: number, y: number, up = 0) =>
    flatten(toSpace({ x, y }, up, config))
  const east = room.x + room.width
  const south = room.y + room.height
  const player = corner(place.x, place.y, heightInView(map, place, config))
  return {
    width,
    height,
    pixelsPerTile,
    centre: {
      x: middleOf(
        player.x,
        width / pixelsPerTile,
        corner(room.x, south, floor).x - MARGIN,
        corner(east, room.y, floor).x + MARGIN,
      ),
      y: middleOf(
        player.y,
        height / pixelsPerTile,
        corner(room.x, room.y, WALL_HEIGHT).y - MARGIN,
        corner(east, south, floor).y + MARGIN,
      ),
    },
  }
}

/** How long the camera takes to go from one room to the next. */
export const GLIDE_SECONDS = 0.5

const ease = (share: number) => share * share * (3 - 2 * share)
/** How much of the pace it had is still in it: it all goes as it gets there. */
const carried = (share: number) => share * (1 - share) ** 2

const NONE: View["centre"] = { x: 0, y: 0 }

/**
 * Has the view glide from one room to the next rather than cut. It goes on at the
 * pace it had, as when it followed the player up to the door, and eases into the
 * next room. In a room it follows at once. With reduced motion it cuts.
 * `seconds` is any clock that goes on.
 */
export const createGlide = (
  /** How far off in the picture what one sees goes on in another room, if it does at once */
  shiftTo: (from: string, to: string) => ScreenPoint | null = () => null,
) => {
  let room: string | undefined
  let last: Readonly<{ centre: View["centre"]; seconds: number }> | undefined
  /** How far it goes in a second. */
  let pace = NONE
  let from: Readonly<{
    centre: View["centre"]
    pace: View["centre"]
    since: number
  }> | null = null

  const show = (view: View, seconds: number): View => {
    const { centre } = view
    const passed = last ? seconds - last.seconds : 0
    if (last && passed > 0) {
      pace = {
        x: (centre.x - last.centre.x) / passed,
        y: (centre.y - last.centre.y) / passed,
      }
    }
    last = { centre, seconds }
    return view
  }

  return (view: View, map: string, seconds: number, cut = false): View => {
    if (map !== room && last && !cut) {
      // From the last picture, or it would stand still for this one.
      const shift = (room !== undefined && shiftTo(room, map)) || NONE
      const { x, y } = last.centre
      const centre = { x: x + shift.x, y: y + shift.y }
      last = { ...last, centre }
      from = { centre, pace, since: last.seconds }
    }
    room = map
    const share = from ? (seconds - from.since) / GLIDE_SECONDS : 1
    if (!from || share >= 1 || cut) {
      from = null
      return show(view, seconds)
    }
    const along = ease(Math.max(0, share))
    const drift = carried(Math.max(0, share)) * GLIDE_SECONDS
    const { centre, pace: had } = from
    return show(
      {
        ...view,
        centre: {
          x: centre.x + (view.centre.x - centre.x) * along + had.x * drift,
          y: centre.y + (view.centre.y - centre.y) * along + had.y * drift,
        },
      },
      seconds,
    )
  }
}

/**
 * The step of the last bang that shakes the picture, or null: the wind throws the front
 * door open, or lightning right outside puts the power out.
 */
export const bangedAt = (
  state: Pick<GameState, "step" | "wind" | "power">,
): number | null => {
  const bangs = [openedAt(state), cutSince(state.power)].filter(
    (at) => at !== null && at !== undefined,
  )
  return bangs.length > 0 ? Math.max(...bangs) : null
}

/** How the picture shakes: for so long, so far at first, in tiles, and so fast. */
const SHAKES = { seconds: 0.55, far: 0.16, perSecond: 13 }

/** How far off it is, so many seconds after a bang. */
export const shakeAt = (seconds: number): View["centre"] => {
  if (seconds < 0 || seconds >= SHAKES.seconds) return NONE
  const left = SHAKES.far * (1 - seconds / SHAKES.seconds) ** 2
  const turn = 2 * Math.PI * SHAKES.perSecond * seconds
  return { x: left * Math.cos(turn), y: 0.7 * left * Math.sin(1.3 * turn) }
}

/** How long the zoom takes to go most of the way (63%) to where it is wanted. */
const ZOOM_SECONDS = 0.07

/** So near to the wanted zoom, as a share of it, that nobody sees the rest. */
const ZOOM_REACHED = 0.001

/**
 * Has the zoom ease to where it is wanted, or cut there with reduced motion.
 * `seconds` is any clock that goes on.
 */
export const createZoomEase = () => {
  let last: Readonly<{ zoom: number; seconds: number }> | undefined
  return (wanted: number, seconds: number, cut = false): number => {
    const passed = last ? Math.max(0, seconds - last.seconds) : 0
    const left = last
      ? (last.zoom - wanted) * Math.exp(-passed / ZOOM_SECONDS)
      : 0
    const isThere = cut || Math.abs(left) < wanted * ZOOM_REACHED
    const zoom = isThere ? wanted : wanted + left
    last = { zoom, seconds }
    return zoom
  }
}
