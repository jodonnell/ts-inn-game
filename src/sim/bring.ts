import { CONFIG, type Config } from "./config"
import type { GameState } from "./state"
import { bringWontLeave } from "./wontLeave"
import type { World } from "./world"

/*
 * What goes wrong on some later day, brought to any game at once, whatever the day: to look
 * at it in a development build. No rule asks for it.
 */

type Bring = (world: World, state: GameState, config?: Config) => GameState

const BRINGERS: ReadonlyMap<string | null, Bring> = new Map([
  [
    "wontLeave",
    (world, state, config = CONFIG) => bringWontLeave(world, state, config),
  ] satisfies [string, Bring],
])

/** What brings the trouble of this name, if there is one. */
export const bringerOf = (name: string | null): Bring | undefined =>
  BRINGERS.get(name)
