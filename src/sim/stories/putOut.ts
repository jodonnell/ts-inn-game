import { payBill } from "../checkingOut"
import type { Config } from "../config"
import type { LineId } from "../dialogue"
import { pieceOf } from "../luggage"
import type { GameState, Guest } from "../state"
import type { World } from "../world"
import { withMember } from "./cast"
import type { CastMember } from "./memory"

/*
 * Guests who are none any more by what happens in a story, and are still there: they go on
 * as one of its cast, see cast.ts, and their key is on its hook.
 */

/** The state with a guest as one of the cast from now on, at this and with this to say. */
export const putOut = (
  world: World,
  state: GameState,
  guest: Guest,
  { who, does }: Pick<CastMember, "who" | "does">,
  line?: LineId,
): GameState => {
  const { room, through } = guest
  // Whoever is in bed gets up behind their door.
  const isUp = room === null || guest.doing === undefined
  const place = isUp ? guest.place : world.guestRooms[room].guestDestination
  const out: GameState = {
    ...state,
    guests: state.guests.filter(({ id }) => id !== guest.id),
    players: state.players.map((player) => {
      if (player.talk?.guest !== guest.id) return player
      const { talk: _, ...others } = player
      void _
      return others
    }),
    // What they came with is nobody's any more.
    luggage: Object.fromEntries(
      Object.entries(state.luggage).filter(
        ([id]) => pieceOf(id)?.owner !== guest.id,
      ),
    ),
    keys: room === null ? state.keys : { ...state.keys, [room]: "rack" },
  }
  return withMember(out, {
    ...{ who, place, does, since: state.step },
    ...(through && isUp && { through }),
    ...(line && { says: { line, since: state.step } }),
  })
}

/** The state once a guest has paid for their room without coming to the desk, if they have one. */
export const billed = (
  state: GameState,
  guest: Guest,
  config: Config,
): GameState =>
  guest.room === null
    ? state
    : payBill(
        {
          ...state,
          guests: state.guests.map((each) =>
            each.id === guest.id
              ? { ...each, plan: "checkOut" as const }
              : each,
          ),
        },
        ...([guest.id, null, state.step, config] as const),
      )
