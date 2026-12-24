import type { OwnWordId } from "./dialogue"
import { isLoose } from "./mice"
import { distance } from "./scurrying"
import type { GameState, MouseState } from "./state"
import { isInStreet, type Place, type World } from "./world"

/*
 * The best that can come of a mouse in the inn: it is chased out of the front door, and
 * runs off down the street. Whoever was behind it calls something after it, as a sign
 * that it is gone for good.
 */

const isOutside = (world: World, mouse: MouseState | undefined) =>
  isLoose(mouse) && isInStreet(world, mouse.place)

/** The players, with that one of some who is nearest to a place calling something out. */
export const callOut = (
  some: GameState["players"],
  { step, players }: Pick<GameState, "step" | "players">,
  at: Place,
  choice: OwnWordId,
): GameState["players"] => {
  const [nearest] = some
    // What was said in a conversation is what the guest replies to.
    .filter(({ away, inBed, talk }) => !away && inBed === undefined && !talk)
    .toSorted(
      (one, other) => distance(one.place, at) - distance(other.place, at),
    )
  return players.map((player) =>
    player.id === nearest?.id
      ? { ...player, said: { choice, since: step } }
      : player,
  )
}

/** The players at the end of a step, given where the mice were before and are now. */
export const seeOff = (
  world: World,
  before: GameState["mice"],
  { step, players, mice }: Pick<GameState, "step" | "players" | "mice">,
): GameState["players"] => {
  const mouse = Object.keys(mice).flatMap((room) => {
    const now = mice[room]
    return isLoose(now) &&
      isOutside(world, now) &&
      !isOutside(world, before[room])
      ? [now]
      : []
  })[0]
  if (!mouse) return players
  return callOut(players, { step, players }, mouse.place, "andStayOut")
}
