import { saidAside } from "./aside"
import { stepsIn, timeOf } from "./clock"
import type { Config } from "./config"
import type { ShoeWordId } from "./dialogue"
import { isHeldBy } from "./loose"
import { isClosed } from "./openRooms"
import { randomBelow } from "./random"
import { isInReach } from "./reach"
import { withChanged } from "./shared"
import { lineSteps } from "./speech"
import { bodyOf } from "./standing"
import type { GameState, Player, Shoe } from "./state"
import { isStayingOn } from "./stays"
import {
  distance,
  partWay,
  roomAt,
  type Litter,
  type Place,
  type Rect,
  type World,
} from "./world"

/*
 * The shoe that somebody who left has forgotten, on some later days: see laterEvents.ts. It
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

/** What a tap with empty hands does at the wardrobe with the shoe in it. */
export type TakeShoeTap = Readonly<{
  kind: "takeShoe"
  id: string
  room: string
}>
/** What one beside whose it is does: hand it over, or ask them to wait longer without it. */
export type OwnerTap =
  Readonly<{ kind: "giveShoe"; id: string }> | Readonly<{ kind: "askToWait" }>
export type ShoeTap = TakeShoeTap | OwnerTap

/** The wardrobe of a room, if the shoe that somebody has been told of is in it. */
export const wardrobeToOpenIn = (
  world: World,
  { shoe, litter }: Pick<GameState, "shoe" | "litter">,
  room: string,
): (Rect & Readonly<{ tap: TakeShoeTap }>)[] => {
  if (!shoe || litter[shoe.id].kind !== "putAway") return []
  if (!isShoeWantedIn(world, { shoe, litter }, room)) return []
  const tap = { kind: "takeShoe", id: shoe.id, room } as const
  return world.rooms[room].furniture
    .filter(({ kind }) => kind === "wardrobe")
    .map((wardrobe) => ({ ...wardrobe, tap }))
}

/** Where they wait: out front, beside the way to the door. */
const waitingSpot = (
  world: World,
  { unitsPerTile }: Config,
): Place | undefined => {
  const { rooms, desk, wayOut } = world
  if (!wayOut) return undefined
  const lobby = roomAt(world, desk)
  const door = rooms[roomAt(world, wayOut)].doors.find(
    ({ to }) => to.room === lobby,
  )
  return (
    door && {
      x: door.x + door.width + Math.round(unitsPerTile / 2),
      y: door.y - Math.round((3 * unitsPerTile) / 4),
    }
  )
}

/** The steps from which on they come, stand out front, and have waited for long enough. */
const timesOf = (world: World, shoe: Shoe, config: Config) => {
  const { comesAfter, waits, waitsLonger } = config.shoe
  const spot = waitingSpot(world, config)
  const { told } = shoe
  if (told === undefined || !spot || !world.wayOut) return null
  const walks = Math.ceil(distance(world.wayOut, spot) / config.guestSpeed)
  const comes = told + stepsIn(comesAfter, config)
  const stays = waits + (shoe.asked ? waitsLonger : 0)
  const until = comes + walks + stepsIn(stays, config)
  return { spot, walks, comes, isThere: comes + walks, until }
}

/** What they do in a step: nothing before they come, and once they are gone. */
export const ownerDoes = (
  world: World,
  { shoe, step }: Pick<GameState, "shoe" | "step">,
  config: Config,
): "comes" | "waits" | "isFedUp" | "leaves" | "isGone" | null => {
  const times = shoe && timesOf(world, shoe, config)
  if (!times || step < times.comes) return null
  if (shoe.left !== undefined)
    return step >= setsOffAt(shoe, config) + times.walks ? "isGone" : "leaves"
  if (step < times.isThere) return "comes"
  return step < times.until ? "waits" : "isFedUp"
}

/** They finish what they say first. */
const setsOffAt = ({ left = 0, says }: Shoe, config: Config) =>
  says ? says.since + lineSteps(says.line, config) : left

/** Where they are, or null while they aren't on the street. */
export const ownerAt = (
  world: World,
  state: Pick<GameState, "shoe" | "step">,
  config: Config,
): Place | null => {
  const { shoe, step } = state
  const does = ownerDoes(world, state, config)
  const times = shoe && timesOf(world, shoe, config)
  if (!does || does === "isGone" || !times || !world.wayOut) return null
  const { spot, walks } = times
  const gone =
    does === "comes"
      ? times.isThere - step
      : does === "leaves"
        ? Math.max(0, step - setsOffAt(shoe, config))
        : 0
  return gone === 0 ? spot : partWay(spot, world.wayOut, gone / walks)
}

/** What a tap beside them does, while they wait. */
export const ownerTapOf = (
  world: World,
  state: Pick<GameState, "shoe" | "step" | "litter">,
  { id, place }: Player,
  config: Config,
): OwnerTap | null => {
  const at = ownerAt(world, state, config)
  if (!at || ownerDoes(world, state, config) !== "waits") return null
  if (roomAt(world, at) !== roomAt(world, place)) return null
  if (!isInReach(place, bodyOf({ place: at }, config), config)) return null
  const shoe = state.shoe!
  if (isHeldBy(state.litter[shoe.id], id))
    return { kind: "giveShoe", id: shoe.id }
  return shoe.asked ? null : { kind: "askToWait" }
}

type Met = Pick<GameState, "shoe" | "litter" | "rewards" | "players">

/**
 * The state after such a tap, from this step on. It changes nothing if someone settled
 * before them has left it nothing to do.
 */
export const meetOwner = <T extends Met>(
  state: T,
  tap: OwnerTap,
  by: string,
  since: number,
  config: Config,
): T => {
  const { shoe, litter, rewards = [], players } = state
  if (!shoe || shoe.left !== undefined) return state
  // Once that has been said
  const answers = since + config.replySteps
  const saying = (choice: ShoeWordId) =>
    withChanged(players, by, (player) => saidAside(player, choice, since))
  if (tap.kind === "askToWait") {
    if (shoe.asked) return state
    const says = { line: "waitsForShoe", since: answers } as const
    return {
      ...{ ...state, shoe: { ...shoe, asked: true, says } },
      players: saying("shoeIsComing"),
    }
  }
  if (!isHeldBy(litter[tap.id], by)) return state
  return {
    ...state,
    litter: { ...litter, [tap.id]: { kind: "putAway" } },
    shoe: { ...shoe, left: since, says: { line: "getsShoe", since: answers } },
    rewards: [...rewards, { amount: config.shoe.tip, paidAt: since }],
    players: saying("hereIsShoe"),
  }
}

/**
 * The state after such a tap at the wardrobe. It changes nothing if someone settled before them has left
 * it nothing to do.
 */
export const tapShoe = <T extends Pick<GameState, "litter">>(
  state: T,
  { id }: TakeShoeTap,
  by: string,
): T =>
  state.litter[id].kind === "putAway"
    ? { ...state, litter: { ...state.litter, [id]: { kind: "carried", by } } }
    : state

/** Whether the shoe that somebody is to fetch is in a room, in its wardrobe or on the floor. */
export const isShoeWantedIn = (
  world: World,
  { shoe, litter }: Pick<GameState, "shoe" | "litter">,
  room: string,
): boolean => {
  if (!shoe || shoe.told === undefined || shoe.left !== undefined) return false
  const at = litter[shoe.id]
  return at.kind === "floor"
    ? roomAt(world, at) === room
    : at.kind === "putAway" && roomOfShoe(world, shoe.id) === room
}

/** Whether a player has it in hand, and whose it is still comes or waits for it. */
export const hasWantedShoe = (
  { shoe, litter }: Pick<GameState, "shoe" | "litter">,
  { id }: Pick<Player, "id">,
): boolean =>
  shoe?.told !== undefined &&
  shoe.left === undefined &&
  isHeldBy(litter[shoe.id], id)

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
  config: Config,
): GameState => {
  const { guests } = state
  const { looks } = config.arrivals
  const open = Object.keys(world.guestRooms).filter(
    (room) => !isClosed(world, state, room),
  )
  const isTaken = (room: string) =>
    guests.some((guest) => guest.room === room && isStayingOn(guest))
  const taken = shoesIn(world, state, open.filter(isTaken))
  const shoes = taken.length > 0 ? taken : shoesIn(world, state, open)
  if (state.shoe || shoes.length === 0) return state
  // As good as by chance, as nobody knows the step
  const which = randomBelow(state.step, shoes.length)
  // Nobody who is there looks like them, unless all looks are taken.
  const all = Array.from({ length: looks }, (_, look) => look)
  const free = all.filter((look) => guests.every((each) => each.look !== look))
  const from = free.length > 0 ? free : all
  const looksLike = randomBelow(which.random, from.length)
  return {
    ...state,
    shoe: {
      ...{ id: shoes[which.value].id, look: from[looksLike.value] },
      ringsAt: Math.floor(timeOf(state, config)),
    },
  }
}
