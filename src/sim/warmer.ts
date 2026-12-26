import type { Config } from "./config"
import { trayOf } from "./cooking"
import { lyingAt } from "./loose"
import type { GameState, Tray } from "./state"
import type { Place, World } from "./world"

/*
 * The lamp on the counter of the kitchen that keeps trays warm, once it is bought. What stands
 * under it is on the floor as far as the state knows, right where the counter is, and gets no
 * colder from the step on that the tray says. Whoever picks it up has it go on from there.
 */

/** The places under it, from the left. */
export const placesUnderLamp = (
  { rooms, kitchen }: World,
  { breakfast: { underLamp } }: Config,
): readonly Place[] => {
  const lamp = kitchen
    ? rooms[kitchen].furniture.find(({ kind }) => kind === "warmer")
    : undefined
  if (!lamp) return []
  // As the counter goes less far to the front than its piece of the floor
  const y = Math.round(lamp.y + 0.4 * lamp.height)
  return Array.from({ length: underLamp }, (_, i) => ({
    x: Math.round(lamp.x + ((i + 0.5) / underLamp) * lamp.width),
    y,
  }))
}

type Trays = Pick<GameState, "trays">

/** The state after a player has put the tray in their hands under it, in the step after this one. */
export const keepWarm = <T extends Trays>(
  world: World,
  state: T,
  playerId: string,
  step: number,
  config: Config,
): T => {
  const { trays } = state
  const held = trayOf(state, playerId)
  const spots = placesUnderLamp(world, config).map((place) =>
    lyingAt(place, config.breakfast.traySize),
  )
  const spot = spots.find(
    ({ x, y }) =>
      !Object.values(trays).some(
        (tray) =>
          tray.warm !== undefined &&
          tray.kind === "floor" &&
          tray.x === x &&
          tray.y === y,
      ),
  )
  if (!held || !spot) return state
  const [id, { kind: _, ...tray }] = held
  const { by: __, ...food } = tray as Omit<typeof tray, "by"> & { by?: string }
  void [_, __]
  const under = { ...food, ...spot, warm: step + 1 } as Tray
  return { ...state, trays: { ...trays, [id]: under } }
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
