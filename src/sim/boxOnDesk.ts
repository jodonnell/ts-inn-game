import type { Config } from "./config"
import { deskOf } from "./eggs"
import { isHeldBy, lyingAt } from "./loose"
import type { GameState, Whereabouts } from "./state"
import {
  isOn,
  middleOf,
  roomAt,
  type Place,
  type Rect,
  type World,
} from "./world"

/*
 * The box that somebody leaves on the front desk: see mothersBox.ts. It is kept among what a
 * guest gives away, see keepsakes.ts, and is carried and put down like that. The desk is the
 * one piece of furniture on which it can stand.
 */

/** Its id, and what it is. */
export const BOX = "mothers-box"

/** What a tap at the desk does with the box in hand. */
export type SetOnDeskTap = Readonly<{ kind: "setOnDesk"; id: string }>

/** Where its middle is on the desk, clear of all else on it. */
export const spotOnDesk = (
  world: World,
  { mother: { along } }: Config,
): Place | null => {
  const desk = deskOf(world)
  return (
    desk && {
      x: desk.x + Math.round(along * desk.width),
      y: Math.floor(middleOf(desk).y),
    }
  )
}

/** Where it stands on the desk, or beside it in an inn whose desk is only a place. */
export const lyingOnDesk = (world: World, config: Config) =>
  lyingAt(spotOnDesk(world, config) ?? world.desk, config.mother.size)

/** Whether it stands there now. */
export const isOnDesk = (
  world: World,
  at: Whereabouts | undefined,
  { mother: { size } }: Config,
): boolean => {
  const desk = deskOf(world)
  return (
    desk !== null &&
    at?.kind === "floor" &&
    isOn(middleOf({ ...at, ...size }), desk)
  )
}

/** The desk, if it is in this room, for who has the box in hand. */
export const deskForBox = (
  world: World,
  room: string,
): (Rect & Readonly<{ tap: SetOnDeskTap }>)[] => {
  const desk = roomAt(world, world.desk) === room && deskOf(world)
  return desk ? [{ ...desk, tap: { kind: "setOnDesk", id: BOX } }] : []
}

/** The state after such a tap, if the player still had it. */
export const setOnDesk = <T extends Pick<GameState, "keepsakes">>(
  world: World,
  state: T,
  by: string,
  config: Config,
): T => {
  const { keepsakes } = state
  return Object.hasOwn(keepsakes, BOX) && isHeldBy(keepsakes[BOX], by)
    ? {
        ...state,
        keepsakes: { ...keepsakes, [BOX]: lyingOnDesk(world, config) },
      }
    : state
}
