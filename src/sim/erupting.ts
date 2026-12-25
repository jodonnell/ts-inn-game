import type { Config } from "./config"
import type { GameState, Mud } from "./state"

/*
 * What a geyser is like at a moment: which toilets of guest rooms erupt, and what is to be
 * done about it. How it goes on is in geyser.ts.
 */

type Geysers = Pick<GameState, "geyser">

/** The toilet of a guest room that erupts now, if it does. */
export const eruptionIn = ({ geyser }: Geysers, room: string) => {
  const toilet =
    geyser && Object.hasOwn(geyser.toilets, room)
      ? geyser.toilets[room]
      : undefined
  return toilet === "clear" ? undefined : toilet
}

/** Whether the toilet of a guest room erupts now. */
export const isErupting = (state: Geysers, room: string): boolean =>
  eruptionIn(state, room) !== undefined

/** Whether it is about to, and gurgles. */
export const isGurgling = ({ geyser }: Geysers, room: string): boolean =>
  geyser?.next?.room === room

/** What there is to do at the toilet of a guest room, if it erupts or gurgles. */
export const plungingIn = (
  state: Geysers,
  room: string,
  { geyser: { plungeSteps, soothSteps } }: Config,
): Readonly<{ work: number; workSteps: number; floods?: true }> | undefined => {
  const toilet = eruptionIn(state, room)
  if (toilet) return { work: toilet.work, workSteps: plungeSteps, floods: true }
  const next = state.geyser?.next
  return next?.room === room
    ? { work: next.work, workSteps: soothSteps }
    : undefined
}

/** Who a puddle is by, as what a guest leaves is by them, and the room it came from. */
const GEYSER = "geyser"
export const puddleId = (step: number, room: string) =>
  `mud-${step}-${GEYSER}-${room}`

/** The room whose water it is, from who a puddle is by, or none if that is somebody. */
export const roomOfWater = (by: string): string | undefined =>
  by.startsWith(`${GEYSER}-`) ? by.slice(GEYSER.length + 1) : undefined

/** Whether what lies on the floor is water of a geyser, and no mud. */
export const isGeyserPuddle = ({ id }: Pick<Mud, "id">): boolean =>
  id.includes(`-${GEYSER}-`)
