import { saidAside } from "./aside"
import { bedOf, isInBed, isUpset } from "./beds"
import type { Config } from "./config"
import { nearest, isInReach } from "./reach"
import { withChanged } from "./shared"
import { hasWantedShoe, isShoeWantedIn, roomOfShoe } from "./shoe"
import { bodyOf } from "./standing"
import type { GameState, Guest, Player } from "./state"
import { roomAt, type World } from "./world"

/*
 * Who is startled as a player comes in for the shoe in their wardrobe, see intruding.ts, can
 * be told what it is about. Then they are calm again at once, and it costs nothing.
 */

/** What a tap does beside such a guest. */
export type SorryTap = Readonly<{ kind: "apologizeForShoe"; guest: string }>

/** Not to who was woken, whom no shoe in the world consoles. */
export const sorryTapOf = (
  world: World,
  state: Pick<GameState, "shoe" | "litter" | "guests">,
  player: Player,
  config: Config,
): SorryTap | null => {
  const { shoe, guests } = state
  const { place } = player
  const room = roomAt(world, place)
  const isForShoe =
    shoe !== null &&
    roomOfShoe(world, shoe.id) === room &&
    (isShoeWantedIn(world, state, room) || hasWantedShoe(state, player))
  if (!isForShoe) return null
  const bed = bedOf(world, room)
  const isByBed = bed !== undefined && isInReach(place, bed, config)
  const near = guests
    .filter(({ doing }) => isUpset(doing) && doing.then !== undefined)
    .filter((guest) => roomAt(world, guest.place) === room)
    .map((guest) => ({ ...bodyOf(guest, config), guest }))
    .filter(
      (body) =>
        isInReach(place, body, config) || (isByBed && isInBed(body.guest)),
    )
  const found = nearest(place, near)
  return found ? { kind: "apologizeForShoe", guest: found.guest.id } : null
}

/** One who goes on with what they did, as if nobody had come in. */
const forgiving = (guest: Guest, since: number): Guest => {
  const { doing } = guest
  if (!isUpset(doing) || !doing.then) return guest
  const { disturbed: _, wantedQuiet, ...calm } = guest
  void _
  const isStillTired = guest.woken !== undefined || guest.heardSinging
  return {
    ...calm,
    ...(wantedQuiet && isStillTired && { wantedQuiet }),
    doing: doing.then,
    says: { line: "forgivesForShoe", since },
  }
}

/** The state after such a tap, from this step on. */
export const apologize = <T extends Pick<GameState, "guests" | "players">>(
  state: T,
  { guest }: SorryTap,
  by: string,
  since: number,
): T => ({
  ...state,
  guests: withChanged(state.guests, guest, (each) => forgiving(each, since)),
  players: withChanged(state.players, by, (player) =>
    saidAside(player, "sorryForShoe", since),
  ),
})
