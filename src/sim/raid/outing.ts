import { createGame, type GameState } from "../state"
import { RAID_ARENA } from "./street"
import { drawLies } from "./finds"
import { mindAt } from "./minds"
import type { Danger, Den } from "../town/place"
import { TOWN } from "../town/theMap"
import type { World } from "../world"
import { arenaOf } from "../yard/arena"
import { chance } from "../yard/chance"
import { firstYard } from "../yard/create"
import { along, slide, TURN } from "../yard/geometry"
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

/** How many are at home in a den, by how dangerous it is there. */
const MANY: Readonly<Record<Danger, number>> = { 1: 1, 2: 1, 3: 2, 4: 2 }
/** So far from the middle of it they begin, in units. */
const APART = 2600

/** Where each of them is at home. */
const homesIn = (dens: readonly Den[]) =>
  dens.flatMap((den, i) =>
    Array.from({ length: MANY[den.danger] }, (_, at) => {
      const by = along(Math.round((at * TURN) / 3), at === 0 ? 0 : APART)
      return {
        ...{ ...den, id: `den-${i}-${at}` },
        ...slide(RAID_ARENA, den, by, YARD.foes.runner.radius),
      }
    }),
  )

/** Who is about as it begins. */
const foesOf = (seed: number, step: number): Yard["foes"] =>
  Object.fromEntries(
    homesIn(TOWN.dens).map(({ id, x, y, danger, wanders }): [string, Foe] => {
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
