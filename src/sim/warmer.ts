import type { Config } from "./config"
import { trayOf } from "./cooking"
import { freeOnPass, setOnPass } from "./pass"
import type { GameState, Tray } from "./state"
import type { World } from "./world"

/*
 * The heat lamp over the pass, once it is bought: see pass.ts. What stands there then gets no
 * colder from the step on that the tray says. Whoever picks it up has it go on from there.
 */

type Trays = Pick<GameState, "trays" | "kitchen">

/** The state after a player has put the tray in their hands under it, in the step after this one. */
export const keepWarm = <T extends Trays>(
  world: World,
  state: T,
  playerId: string,
  step: number,
  config: Config,
): T => {
  const held = trayOf(state, playerId)
  const spot = freeOnPass(world, state, config)
  if (held?.[1].kind !== "carried" || !spot) return state
  const [id, tray] = held
  const { by: _, ...food } = tray as Extract<Tray, { kind: "carried" }>
  void _
  return {
    ...state,
    trays: { ...state.trays, [id]: setOnPass(spot, food, state, step) },
  }
}

/** The same once somebody has taken one from there: it gets cold again. */
export const takenFromLamp = <T extends Trays>(
  state: T,
  id: string,
  step: number,
): T => {
  if (!Object.hasOwn(state.trays, id)) return state
  const { warm, ...tray } = state.trays[id]
  if (warm === undefined || tray.kind !== "carried") return state
  const since = tray.since! + (step + 1 - warm)
  return { ...state, trays: { ...state.trays, [id]: { ...tray, since } } }
}
