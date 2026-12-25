import type { Config } from "./config"
import { hasLoot, NO_LOOT, returned } from "./loot"
import { isInReach, nearest } from "./reach"
import { withChanged } from "./shared"
import { OWNER } from "./shoe"
import { bodyOf, isBehindCounter, isInTalk } from "./standing"
import type { GameState, Guest, Player } from "./state"
import { roomAt, type World } from "./world"

/*
 * Once a guest has taken anything of the inn, see thief.ts, players can ask whomever they
 * meet out of their room whether it was them. Nothing but what one sees tells who it is: all
 * are asked alike. Who has it gives all of it back, and anybody else minds being asked.
 */

/** Whether a guest is out of their room, or leaves for good, and on their feet or in a seat. */
export const canBeAsked = ({ plan, doing, bitten, tipsy }: Guest): boolean => {
  if (bitten || tipsy) return false
  switch (plan) {
    case "sit":
      return doing === "sitting"
    case "goUp":
      return doing === "toBed"
    case "goOut":
    case "comeBack":
    case "getCoffee":
    case "goSit":
    case "goSteal":
    case "bringKey":
    case "leave":
      return doing === undefined
    default:
      return false
  }
}

/** The guest beside a player whom a tap would ask, if anything is missing. */
export const askTapOf = (
  world: World,
  { guests, players }: Pick<GameState, "guests" | "players">,
  { place, talk }: Player,
  config: Config,
): Readonly<{ kind: "talk"; guest: string }> | null => {
  if (talk || isBehindCounter(world, place) || !guests.some(hasLoot))
    return null
  const room = roomAt(world, place)
  const near = guests.flatMap((guest) => {
    const body = bodyOf(guest, config)
    const canAsk =
      canBeAsked(guest) &&
      // Who comes by for a shoe is no guest: see shoe.ts.
      guest.id !== OWNER &&
      !isInTalk(players, guest.id) &&
      roomAt(world, guest.place) === room &&
      isInReach(place, body, config)
    return canAsk ? [{ ...body, id: guest.id }] : []
  })
  const guest = nearest(place, near)
  return guest ? { kind: "talk", guest: guest.id } : null
}

/** The state once a guest has been asked, and has said what they have to say to it. */
export const accuse = <T extends Pick<GameState, "guests" | "laundry">>(
  state: T,
  guestId: string,
): T => {
  const guest = state.guests.find(({ id }) => id === guestId)
  if (!guest) return state
  const isThief = hasLoot(guest)
  const changed = withChanged(state.guests, guestId, (each): Guest => {
    const { thief, plan } = each
    if (!isThief || !thief) return { ...each, accused: true }
    const caught = {
      ...each,
      thief: { took: NO_LOOT, nextAt: thief.nextAt, caught: true as const },
    }
    // Who was about to take more goes home.
    return plan === "goSteal"
      ? { ...caught, plan: "goUp", doing: "toBed" }
      : caught
  })
  return {
    ...{ ...state, guests: changed },
    laundry: returned(state.laundry, guest),
  }
}
