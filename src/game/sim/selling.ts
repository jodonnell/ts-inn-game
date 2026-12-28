import { FOUND } from "@/src/outside/town/sim/gives"
import type { LootId } from "@/src/outside/town/sim/place"
import { isAsleep, isInBed } from "@/src/sim/beds"
import { dayOf, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { isBothered } from "@/src/sim/mice"
import { withEarned } from "@/src/sim/money"
import { isOut } from "@/src/sim/outings"
import { isInTalk } from "@/src/sim/standing"
import type { Guest, Player } from "@/src/sim/state"
import { canTalk } from "@/src/sim/talking"
import { distance, findRoom, type World } from "@/src/sim/world"
import { heldIn } from "./held"
import type { Town, WholeState } from "./state"

/*
 * Any guest who is up buys anything that is worth something, for its worth: what a player has in
 * their backpack, and what is in the chest, wherever that is. See looking.ts for how it goes on.
 */

/** How near one has to be to begin, and how far off either can be until it is over, in tiles. */
const NEAR = { begins: 1.9 }
export const FAR = 3.2

/** Whether a guest is somebody to sell to: not who lives here, nor who only does what the town has them do. */
export const isBuyer = (town: Town, guest: Guest): boolean =>
  !isOut(guest) &&
  !isAsleep(guest) &&
  !isInBed(guest) &&
  !isBothered(guest.doing) &&
  !Object.hasOwn(town.residents, guest.id) &&
  !heldIn(town).includes(guest.id)

export const isWithin = (
  world: World,
  { place }: Pick<Player, "place">,
  guest: Pick<Guest, "place">,
  far: number,
  { unitsPerTile }: Config,
): boolean =>
  distance(place, guest.place) <= far * unitsPerTile &&
  findRoom(world, place) === findRoom(world, guest.place)

/** The nearest guest who would buy something of this player now, if there is anything, or null. */
export const buyerFor = (
  world: World,
  { guests, players, town }: WholeState,
  player: Player,
  config: Config,
): string | null => {
  if (!town) return null
  const [nearest] = guests
    .filter(
      (guest) =>
        isWithin(world, player, guest, NEAR.begins, config) &&
        isBuyer(town, guest) &&
        // That comes first, from where they can be talked to.
        !canTalk(guest) &&
        !isInTalk(players, guest.id),
    )
    .toSorted(
      (one, other) =>
        distance(player.place, one.place) - distance(player.place, other.place),
    )
  return nearest?.id ?? null
}

/** Whether they are still there, for the player who sells them something. */
export const isStillBuying = (
  world: World,
  { guests, town }: WholeState,
  player: Player,
  buyer: string,
  config: Config,
): boolean => {
  const guest = guests.find(({ id }) => id === buyer)
  return (
    town !== undefined &&
    guest !== undefined &&
    isBuyer(town, guest) &&
    isWithin(world, player, guest, FAR, config)
  )
}

/** The state with the money for what was sold. */
export const paidFor = (
  state: WholeState,
  what: LootId,
  config: Config,
): WholeState => ({
  ...state,
  earned: withEarned(
    state,
    FOUND[what].worth,
    dayOf(timeOf(state, config), config),
  ),
})
