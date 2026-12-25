import type { Config } from "./config"
import { heldOf, isHeldBy, without } from "./loose"
import { withChanged } from "./shared"
import { isInTalkingReach } from "./standing"
import type { GameState, Player } from "./state"
import type { World } from "./world"

/*
 * What Priscilla Oake gives away in the evening and wants back in the morning: see
 * priscilla.ts. They are carried and put down like all else, see litter.ts, by players and
 * by the guests who help themselves. The state has those that are out of her room.
 */

/** In the order in which she parts with them. */
export const KEEPSAKES = [
  ...(["teapot", "hatbox", "clock", "portrait", "silverCandlestick"] as const),
] as const
export type Keepsake = (typeof KEEPSAKES)[number]

const PREFIX = "keepsake-"

/** There is one of each, so what it is makes its id. */
export const keepsakeIdOf = (kind: Keepsake): string => `${PREFIX}${kind}`

/** What one is by its id, or undefined for anything else. */
export const keepsakeOf = (id: string): Keepsake | undefined =>
  KEEPSAKES.find((kind) => keepsakeIdOf(kind) === id)

/** What a tap beside her does in the morning, with one of them in hand. */
export type GiveKeepsakeTap = Readonly<{
  kind: "giveKeepsake"
  id: string
  /** Who she is. */
  guest: string
}>

/** That tap, if a player has one in hand, and she is near and wants it back by now. */
export const giveKeepsakeTapOf = (
  world: World,
  { keepsakes, priscilla, guests }: GameState,
  { id: playerId, place }: Player,
  config: Config,
): GiveKeepsakeTap | null => {
  const [id] = heldOf(keepsakes, playerId) ?? []
  if (id === undefined || !priscilla?.wants) return null
  const her = guests.find((guest) => guest.id === priscilla.guest)
  return her && isInTalkingReach(world, place, her, config)
    ? { kind: "giveKeepsake", id, guest: her.id }
    : null
}

/** The state once she has it back, in this step, if the player still had it. */
export const giveKeepsake = <T extends Pick<GameState, "keepsakes" | "guests">>(
  state: T,
  { id, guest }: GiveKeepsakeTap,
  playerId: string,
  since: number,
): T => {
  const { keepsakes, guests } = state
  if (!Object.hasOwn(keepsakes, id) || !isHeldBy(keepsakes[id], playerId))
    return state
  return {
    ...state,
    keepsakes: without(keepsakes, id),
    guests: withChanged(guests, guest, (her) => ({
      ...her,
      says: { line: "hasOneBack", since },
    })),
  }
}
