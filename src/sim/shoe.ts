import type { Config } from "./config"
import { isClosed } from "./openRooms"
import { randomBelow } from "./random"
import type { GameState, Player } from "./state"
import { isStayingOn } from "./stays"
import type { Litter, World } from "./world"

/*
 * The shoe that somebody who left has forgotten, on some later days: see troubles.ts. It
 * is one of the inn's own shoes, in the wardrobe of its room, and is carried and put down
 * by the rules of litter.ts. Whose it is rings the desk about it, and then comes by for it.
 * They are no guest: all that is kept of them is `shoe` in the state, until it is over.
 * What of that changes from step to step is in stepShoe.ts.
 */

/** Whose it is, for who talks to them. No guest has this id. */
export const OWNER = "shoe-owner"

/** The room in whose wardrobe a shoe goes, by its id. */
export const roomOfShoe = ({ rooms }: World, id: string): string | undefined =>
  Object.keys(rooms).find((room) =>
    rooms[room].litter.some((each) => each.id === id && each.kind === "shoe"),
  )

/** Whether a player is on the phone with them. */
export const isWithOwner = ({ talk }: Pick<Player, "talk">): boolean =>
  talk?.guest === OWNER

/** The shoes in the wardrobes of these rooms. */
const shoesIn = (
  { rooms }: World,
  { litter }: Pick<GameState, "litter">,
  names: readonly string[],
): Litter[] =>
  names.flatMap((room) =>
    rooms[room].litter.filter(
      ({ id, kind }) => kind === "shoe" && litter[id].kind === "putAway",
    ),
  )

/**
 * The state once somebody misses a shoe, about which they ring as soon as the phone is
 * free. It is in a room that others have now, if there is one, or else in an empty one,
 * and nobody misses any if all of them lie about.
 */
export const missShoe = (
  world: World,
  state: GameState,
  now: number,
  { arrivals: { looks } }: Config,
): GameState => {
  const { troubles, guests } = state
  const open = Object.keys(world.guestRooms).filter(
    (room) => !isClosed(world, state, room),
  )
  const isTaken = (room: string) =>
    guests.some((guest) => guest.room === room && isStayingOn(guest))
  const taken = shoesIn(world, state, open.filter(isTaken))
  const shoes = taken.length > 0 ? taken : shoesIn(world, state, open)
  if (state.shoe || shoes.length === 0) return state
  const which = randomBelow(troubles.random, shoes.length)
  // Nobody who is there looks like them, unless all looks are taken.
  const all = Array.from({ length: looks }, (_, look) => look)
  const free = all.filter((look) => guests.every((each) => each.look !== look))
  const from = free.length > 0 ? free : all
  const looksLike = randomBelow(which.random, from.length)
  return {
    ...state,
    troubles: { ...troubles, random: looksLike.random },
    shoe: {
      ...{ id: shoes[which.value].id, look: from[looksLike.value] },
      ringsAt: Math.floor(now),
    },
  }
}
