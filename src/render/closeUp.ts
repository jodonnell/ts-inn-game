import { roomAt, type Point, type World } from "@/src/sim/world"
import { flatten, type View } from "@/src/shared/render/camera"
import { lerp, nearing, smooth } from "@/src/shared/render/easing"
import type { Frame } from "./frame"
import type { SpacePoint } from "@/src/shared/render/space"
import { toStanding } from "./stairs"

/*
 * The camera goes a little closer to a player and the guest they talk to. It is slow, and
 * those two stay where they are in the window, as moving pictures make some people ill.
 */

/** How much larger everything is then, and in how many seconds it goes there and back. */
export const CLOSE_UP = { by: 1.07, goes: 1.8, back: 0.7 }
/** How long it takes to go over most of the way (63%) to another pair. */
const OVER = 0.5
/** How high up it looks: at their chests. */
const HEIGHT = 0.6

const isApart = (one: Point, other: Point) =>
  one.x !== other.x || one.y !== other.y

/**
 * The middle between a player who talks and their guest, in space, or null while they
 * don't. The camera never goes closer while one of the two walks.
 */
export const talkIn = (
  world: World,
  { previous, current, ownWay }: Frame,
  playerId: string,
): SpacePoint | null => {
  const player = current.players.find(({ id }) => id === playerId)
  if (!player?.talk) return null
  const { guest: other } = player.talk
  const guest = current.guests.find(({ id }) => id === other)
  const before = {
    player: previous.players.find(({ id }) => id === playerId),
    guest: previous.guests.find(({ id }) => id === other),
  }
  const isWalking =
    (ownWay && isApart(ownWay.previous, ownWay.current)) ||
    (before.player && isApart(before.player.place, player.place)) ||
    (guest && before.guest && isApart(before.guest.place, guest.place))
  if (isWalking) return null
  const { place } = player
  const isHere = guest && roomAt(world, guest.place) === roomAt(world, place)
  const [one, two] = [place, isHere ? guest.place : place]
  return toStanding(
    world,
    { x: (one.x + two.x) / 2, y: (one.y + two.y) / 2 },
    HEIGHT,
  )
}

/**
 * Has a view go closer to a point, for as long as there is one, and back again. With
 * reduced motion it stays as it is. `seconds` is any clock that goes on.
 */
export const createCloseUp = () => {
  let share = 0
  let about: View["centre"] | null = null
  let last: number | undefined
  return (
    view: View,
    middle: SpacePoint | null,
    seconds: number,
    cut = false,
  ): View => {
    const passed = last === undefined ? 0 : Math.max(0, seconds - last)
    last = seconds
    const wanted = middle && flatten(middle)
    if (!about || share === 0) about = wanted
    else if (wanted) {
      const over = 1 - Math.exp(-passed / OVER)
      about = {
        x: lerp(about.x, wanted.x, over),
        y: lerp(about.y, wanted.y, over),
      }
    }
    const { by, goes, back } = CLOSE_UP
    share = cut
      ? 0
      : nearing(share, wanted ? 1 : 0, passed, wanted ? goes : back)
    if (share === 0 || !about) return view
    const closer = lerp(1, by, smooth(share))
    const { centre, pixelsPerTile } = view
    return {
      ...view,
      pixelsPerTile: pixelsPerTile * closer,
      centre: {
        x: about.x + (centre.x - about.x) / closer,
        y: about.y + (centre.y - about.y) / closer,
      },
    }
  }
}
