import { createGame, type GameState } from "../state"
import { drawLies } from "./finds"
import { mindAt } from "./minds"
import type { Danger } from "../town/place"
import { TOWN } from "../town/theMap"
import type { World } from "../world"
import { arenaOf } from "../yard/arena"
import { chance } from "../yard/chance"
import { firstYard } from "../yard/create"
import { TURN } from "../yard/geometry"
import { YARD } from "../yard/numbers"
import type { Foe, FoeKind, Yard } from "../yard/state"

/*
 * To try out how going out feels, without the loop around it: a game that is an outing from
 * the start. As with the yard, the inn stands still behind it, and none of it is ever saved.
 */

type Options = Readonly<{ seed: number; players: readonly string[] }>

/** Who can be where, by how dangerous it is there. */
const KINDS: Readonly<Record<Danger, readonly FoeKind[]>> = {
  1: ["runner", "runner", "runner", "caller"],
  2: ["runner", "runner", "spitter", "hider", "caller"],
  3: ["runner", "spitter", "hider", "hider", "caller"],
  4: ["runner", "spitter", "hider", "caller"],
}

/** Who is about as it begins: one in each den. */
const foesOf = (seed: number, step: number): Yard["foes"] =>
  Object.fromEntries(
    TOWN.dens.map(({ x, y, danger, wanders }, i): [string, Foe] => {
      const id = `den-${i}`
      const kinds = KINDS[danger]
      const kind = kinds[chance(seed, `${id} kind`, 0, kinds.length)]
      return [
        id,
        {
          ...{ x, y, kind, does: "walks", since: step, ready: step },
          ...{ way: chance(seed, `${id} way`, 0, TURN) },
          left: YARD.foes[kind].left,
          mind: mindAt({ x, y, wanders }, step),
        },
      ]
    }),
  )

/** An outing from this step on. */
export const firstOuting = (
  options: Options & Readonly<{ step: number }>,
): Yard => {
  const { seed, step } = options
  return {
    ...firstYard("raid", options, arenaOf("raid")),
    phase: { kind: "fight", since: step },
    raid: { lies: drawLies(arenaOf("raid"), TOWN, seed >>> 0) },
    foes: foesOf(seed >>> 0, step),
  }
}

export const outing = (world: World, options: Options): GameState => {
  const game = createGame(world, options)
  return { ...game, yard: firstOuting({ ...options, step: game.step }) }
}
