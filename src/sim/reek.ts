import type { Config } from "./config"
import type { Job, Work } from "./jobs"
import { shared } from "./shared"
import type { GameState } from "./state"
import { roomAt, type Rect, type World } from "./world"

/*
 * Who has been sprayed by the skunk (see skunk.ts) reeks for hours, or until it is washed
 * off, in any bath. Others in the bathroom can scrub along.
 */

const WASH = "wash-"
const isWash = (id: string) => id.startsWith(WASH)

/** The bath, for each player in this room who has something to wash off there. */
export const washesIn = (
  world: World,
  { players }: Pick<GameState, "players">,
  room: string,
  { skunk: { washSteps: workSteps } }: Config,
): (Job & Rect)[] => {
  const bath = world.rooms[room].furniture.find(({ kind }) => kind === "bath")
  if (!bath) return []
  const { x, y, width, height } = bath
  return players.flatMap(({ id, place, reeks, away }) =>
    reeks && !away && roomAt(world, place) === room
      ? [
          {
            ...{ x, y, width, height, id: `${WASH}${id}`, type: "wash" },
            ...{ workSteps, work: reeks.work },
          } as const,
        ]
      : [],
  )
}

/** How much a player has been washed, by the id of that job. */
export const workOnWash = (
  { players }: Pick<GameState, "players">,
  id: string,
): number | undefined =>
  isWash(id)
    ? (players.find((each) => id === `${WASH}${each.id}`)?.reeks?.work ?? 0)
    : undefined

/** The players after a step in which these jobs were worked on: it wears off, or is washed off. */
export const stepReek = (
  { players }: Pick<GameState, "players">,
  worked: readonly Work[],
  { skunk: { washSteps } }: Config,
): GameState["players"] =>
  shared(
    players,
    players.map((player) => {
      const { reeks, ...clean } = player
      if (!reeks) return player
      const id = `${WASH}${player.id}`
      const done = worked
        .filter(({ job }) => job === id)
        .reduce((sum, { work }) => sum + work, 0)
      const work = done > 0 ? reeks.work + done : Math.max(0, reeks.work - 1)
      const left = reeks.left - 1
      return left > 0 && work < washSteps
        ? { ...clean, reeks: { left, work } }
        : clean
    }),
  )
