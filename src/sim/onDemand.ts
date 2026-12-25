import { CONFIG, type Config } from "./config"
import { createGame, type GameOptions } from "./createGame"
import type { GameState, Guest } from "./state"
import { sendToddler } from "./toddler"
import type { World } from "./world"

/*
 * Games in which something that is only drawn for some later day goes wrong at once, to
 * look at it in the dev build and in tests. No game that is played begins so.
 */

/** The first guest who has a room is up in it, and reads. */
const withOneUp = (guests: GameState["guests"]): GameState["guests"] => {
  const first = guests.find(
    ({ room, plan }) => room !== null && plan === "stay",
  )
  return guests.map((guest): Guest => {
    if (guest !== first) return guest
    const { abed: _, ...up } = guest
    void _
    return { ...up, doing: "reading", tired: { ...up.tired, isFalling: false } }
  })
}

/** A new game in which a toddler has just run off: see toddler.ts. */
export const gameWithToddler = (
  world: World,
  options: Omit<GameOptions, "scene">,
  config: Config = CONFIG,
): GameState => {
  const game = createGame(world, options)
  return sendToddler(world, { ...game, guests: withOneUp(game.guests) }, config)
}
