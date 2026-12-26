import type { Config } from "./config"
import type { PlayerInput } from "@/src/shared/sim/input"
import { speedInShoes } from "./shop"
import type { GameState, Player } from "./state"
import { walk } from "./walking"
import type { World } from "./world"

/*
 * Running takes stamina, which nobody is shown. Whoever uses up all of it stands
 * and catches their breath for a while. It comes back with every step that they
 * don't run, whether they walk, stand or are out of breath.
 */

/** One step less of something, and nothing once there is none left. */
const oneLess = (steps: number | undefined) =>
  steps !== undefined && steps > 1 ? steps - 1 : undefined

/** The player after a step in which they didn't run. */
export const rest = (player: Player): Player => {
  const { tired: tiredBefore, puffs: puffsBefore, ...fresh } = player
  if (tiredBefore === undefined && puffsBefore === undefined) return player
  const [tired, puffs] = [oneLess(tiredBefore), oneLess(puffsBefore)]
  return {
    ...fresh,
    ...(tired !== undefined && { tired }),
    ...(puffs !== undefined && { puffs }),
  }
}

/** The player after a step in which they ran. */
const tire = (player: Player, { running }: Config): Player => {
  const tired = (player.tired ?? 0) + 1
  return tired < running.steps
    ? { ...player, tired }
    : { ...player, tired: running.steps, puffs: running.puffSteps }
}

/** Whether a player ran in the step from one of these to the other. */
export const hasRun = (before: Player, after: Player): boolean =>
  (after.tired ?? 0) > (before.tired ?? 0)

/** The player after one step of walking or running, if they have the breath. */
export const go = (
  world: World,
  doors: GameState["doors"],
  player: Player,
  input: PlayerInput,
  config: Config,
  /** What percent of their speed they have, as among bees. */
  percent = 100,
  /** Which of the junk in the cellar is gone. */
  junk?: GameState["junk"],
): Player => {
  if (player.puffs !== undefined) return rest(player)
  const goAt = (speed: number) =>
    walk(
      ...([world, doors, player, input] as const),
      {
        ...config,
        playerSpeed: Math.round(
          (speedInShoes(player, speed, config) * percent) / 100,
        ),
      },
      junk,
    )
  if (!input.runs) return rest(goAt(config.playerSpeed))
  const ran = goAt(config.running.speed)
  // Pushing against a wall is no running.
  return ran === player ? rest(player) : tire(ran, config)
}
