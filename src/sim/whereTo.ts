import { isInBed } from "./beds"
import type { Config } from "./config"
import { doorTowards, roomsInView } from "./doors"
import { canAct } from "./interaction"
import {
  carriedBy,
  placesFor,
  thingOf,
  type PlaceTap,
  type TidiedInto,
} from "./litter"
import type { GameState, Player, Want } from "./state"
import { hasCup } from "./cups"
import { hasSheets, strippedIn } from "./linen"
import { hasTowel, shelvesIn } from "./towels"
import { wantingIn } from "./wishes"
import { roomAt, type World } from "./world"

/*
 * Where what a player has in hand goes, for them to see. It goes by the same rules
 * as a tap beside each place does: see interaction.ts.
 */

/**
 * Something that what is in hand goes into or onto: a bed by its id, who wants a
 * towel by theirs, and all else by its room, which has one at most.
 */
export type Goal = Readonly<{
  kind:
    | ("bed" | "guest" | "bin" | "can" | "dumpster" | "rail" | "shelves")
    | TidiedInto
  id: string
}>

export type WhereTo = Readonly<{
  /** Those in view. */
  goals: readonly Goal[]
  /** The id of the door towards the nearest, if none is in the room one is in. */
  door: string | null
}>

const goalOf = (tap: PlaceTap, room: string): Goal[] => {
  switch (tap.kind) {
    case "putBack":
      return [{ kind: "bed", id: tap.bed }]
    case "hangBack":
      return [{ kind: "rail", id: room }]
    case "tidyAway":
      return [{ kind: tap.into, id: room }]
    case "throwAway":
      return [{ kind: "bin", id: room }]
    case "putInCan":
      return [{ kind: "can", id: room }]
    case "dump":
      return [{ kind: "dumpster", id: room }]
    case "swapLinen":
      return [{ kind: "shelves", id: room }]
    case "canFull":
    case "binFull":
    case "needsLinen":
      return []
  }
}

/** Who wants something brought to a room, and the bed there. */
const wantedIn = (
  world: World,
  state: GameState,
  room: string,
  what: Want,
): Goal[] => {
  const { up, bed } = wantingIn(world, state, room, what)
  return [
    ...(bed ? [{ kind: "bed", id: bed.id } as const] : []),
    // Who is in bed is handed it over that.
    ...up
      .filter((guest) => !isInBed(guest))
      .map(({ id }) => ({ kind: "guest", id }) as const),
  ]
}

/** Where what this player has in hand goes. It is nowhere with empty hands. */
export const whereItGoes = (
  world: World,
  state: GameState,
  player: Player,
  config: Config,
): WhereTo => {
  const held = carriedBy(state, player.id)
  if (held === undefined || !canAct(state, player))
    return { goals: [], door: null }
  const isTowel = hasTowel(state, player.id)
  const isCup = hasCup(state, player.id)
  const what = isCup ? "coffee" : "towel"
  const here = roomAt(world, player.place)
  const rooms = Object.keys(world.rooms)
  // A towel that nobody wants goes back.
  const isWanted =
    (isTowel || isCup) &&
    rooms.some((room) => wantedIn(world, state, room, what).length > 0)
  const goalsIn = (room: string): Goal[] => {
    if (isWanted) return wantedIn(world, state, room, what)
    if (isTowel)
      return shelvesIn(world, state, room, player, config).map(() => ({
        ...{ kind: "shelves", id: room },
      }))
    if (hasSheets(state, player.id))
      return strippedIn(world, state, room).map(({ id }) => ({
        ...{ kind: "bed", id },
      }))
    return placesFor(world, state, held, room, config).flatMap(({ tap }) =>
      goalOf(tap, room),
    )
  }
  const goals = roomsInView(world, state.doors, here).flatMap(goalsIn)
  const all = rooms.filter((room) => goalsIn(room).length > 0)
  if (all.includes(here)) return { goals, door: null }
  const own = Object.hasOwn(state.litter, held)
    ? thingOf(world, held).room
    : undefined
  if (own === undefined) return { goals, door: doorTowards(world, here, all) }
  // Any bin will do, but nobody is sent into another room where a guest stays.
  const isFree = (room: string) =>
    !state.guests.some((guest) => guest.room === room)
  const best = all.includes(own) ? [own] : all.filter(isFree)
  return { goals, door: doorTowards(world, here, best) }
}
