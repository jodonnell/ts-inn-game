import { isLoose } from "./mice"
import { distance } from "./scurrying"
import type { GameState, MouseState } from "./state"
import { isInStreet, type World } from "./world"

/*
 * The best that can come of a mouse in the inn: it is chased out of the front door, and
 * runs off down the street. Whoever was behind it calls something after it, as a sign
 * that it is gone for good.
 */

const isOutside = (world: World, mouse: MouseState | undefined) =>
  isLoose(mouse) && isInStreet(world, mouse.place)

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
  const [nearest] = players
    // What was said in a conversation is what the guest replies to.
    .filter(({ away, inBed, talk }) => !away && inBed === undefined && !talk)
    .toSorted(
      (one, other) =>
        distance(one.place, mouse.place) - distance(other.place, mouse.place),
    )
  return players.map((player) =>
    player.id === nearest?.id
      ? { ...player, said: { choice: "andStayOut", since: step } }
      : player,
  )
}
