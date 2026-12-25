import type { Config } from "./config"
import { isInReach, nearestInReach } from "./reach"
import type { GameState } from "./state"
import { bodyOf } from "./standing"
import { roomAt, type Place, type Rect, type World } from "./world"

/*
 * What makes the noises of a séance, see seance.ts: a set of wind-up teeth that chatter on
 * a loose floorboard, somewhere in the inn. A player takes them with empty hands, and shows
 * them to somebody in the circle. Nobody puts them down: once who has them is gone, they
 * are back where they were.
 */

/** What a tap does with them, and to whom they are shown. */
export type TeethTap =
  | Readonly<{ kind: "takeTeeth" }>
  | Readonly<{ kind: "showTeeth"; guest: string }>

type Around = Pick<GameState, "seance" | "guests">

/** Where they lie and chatter, if they do. */
export const teethIn = (
  _: World,
  { seance }: Pick<GameState, "seance">,
  { unitsPerTile, troubles }: Config,
): Rect | null => {
  if (!seance || seance.teeth.by !== undefined) return null
  const { x, y } = seance.teeth.at
  const size = Math.round(unitsPerTile * troubles.seance.teethTiles)
  return { x: x - size / 2, y: y - size / 2, width: size, height: size }
}

/** Taking them, from beside them. */
export const takeTeethTapOf = (
  world: World,
  state: Around,
  from: Place,
  config: Config,
): TeethTap | null => {
  const teeth = teethIn(world, state, config)
  if (!teeth || !state.seance) return null
  const isHere = roomAt(world, state.seance.teeth.at) === roomAt(world, from)
  return isHere && isInReach(from, teeth, config) ? { kind: "takeTeeth" } : null
}

/** Showing them to the nearest who sits in the circle. */
export const showTeethTapOf = (
  world: World,
  { seance, guests }: Around,
  from: Place,
  config: Config,
): TeethTap | null => {
  const near = guests
    .filter(
      ({ id, plan, place }) =>
        plan === "sit" &&
        roomAt(world, place) === roomAt(world, from) &&
        seance?.circle.some(({ guest }) => guest === id),
    )
    .map((guest) => ({ ...bodyOf(guest, config), id: guest.id }))
  const guest = nearestInReach(from, near, config)
  return guest ? { kind: "showTeeth", guest: guest.id } : null
}

/** The state after such a tap. What comes of showing them is up to seance.ts. */
export const tapTeeth = <T extends Pick<GameState, "seance">>(
  state: T,
  tap: TeethTap,
  by: string,
): T => {
  const { seance } = state
  if (!seance) return state
  const { teeth } = seance
  if (tap.kind === "takeTeeth")
    return teeth.by === undefined
      ? { ...state, seance: { ...seance, teeth: { ...teeth, by } } }
      : state
  return { ...state, seance: { ...seance, shownTo: tap.guest } }
}
