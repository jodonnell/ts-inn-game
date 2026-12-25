import { isAsleep, isInBed } from "./beds"
import { todayOf } from "./clock"
import type { Config } from "./config"
import { isUpForMouse } from "./mice"
import { goesBackTo, isInSuite } from "./intruding"
import { keyTapAt, tapKey, type KeyTap } from "./keys"
import { canBeGiven } from "./openRooms"
import { nearestInReach } from "./reach"
import { isReserved } from "./reserved"
import { shared } from "./shared"
import { bodyOf, isTalkedTo } from "./standing"
import type { GameState, Guest, Player } from "./state"
import { isStayingOn } from "./stays"
import { checkingOutOn } from "./tryOutGuests"
import { roomAt, type Place, type World } from "./world"

/*
 * On some later days a guest is in a hurry as they check out, and hangs their key on the
 * hook of a room that somebody else has: see laterEvents.ts. It can be seen on the rack, as
 * its tag has another number and its own hook is empty. Whoever takes it can hang it
 * where it belongs.
 *
 * Who has been told by a player that they have the room on the tag goes there. If it is just
 * given out instead, who gets it goes by the hook, and walks in on whoever has that room. They come back to the desk, and want another. Who had the room to themselves
 * is awake, and a player who goes up there can say sorry.
 *
 * It rights itself once the key of that hook is back, or either room can't be given to
 * anybody: so nobody ever waits for a key that can't be had.
 */

type Hooks = Pick<GameState, "keys" | "wrongHook">

/** What this player's tap at the hook of a room would do with the key that hangs there. */
export const hookTapAt = (
  { keys, wrongHook }: Hooks,
  hook: string,
  player: Pick<Player, "id" | "owns">,
): KeyTap | null => {
  if (wrongHook?.hook === hook) {
    const tap = keyTapAt(keys, wrongHook.key, player)
    return tap && { ...tap, room: hook }
  }
  const tap = keyTapAt(keys, hook, player)
  const isBare = wrongHook?.key === hook && tap?.kind === "takeKey"
  return isBare ? null : tap
}

/** The state after such a tap. A key that is back on its own hook is right again. */
export const tapHook = <T extends Hooks>(
  state: T,
  tap: KeyTap,
  player: Pick<Player, "id" | "owns">,
): T => {
  const { keys, wrongHook } = state
  if (hookTapAt(state, tap.room, player)?.kind !== tap.kind) return state
  if (wrongHook?.hook === tap.room)
    return {
      ...state,
      keys: tapKey(keys, { ...tap, room: wrongHook.key }, player),
    }
  return {
    ...state,
    keys: tapKey(keys, tap, player),
    ...(wrongHook?.key === tap.room && { wrongHook: null }),
  }
}

/** The room whose hook the key of a room hangs on, or is taken for once in hand. */
export const hookWith = (
  { wrongHook }: Pick<GameState, "wrongHook">,
  room: string,
): string => (wrongHook?.key === room ? wrongHook.hook : room)

/**
 * The room that a guest goes to with the key of this one in their hand: that of the hook
 * it was on, unless a player has told them which is theirs.
 */
export const goesToWith = (
  state: Pick<GameState, "wrongHook">,
  room: string,
  guestId: string,
): string => (state.wrongHook?.told === guestId ? room : hookWith(state, room))

/** The state once a guest has been told that they have this room. */
export const tellOfRoom = <T extends Pick<GameState, "wrongHook">>(
  state: T,
  guestId: string,
  room: string,
): T => {
  if (!state.wrongHook) return state
  const { told, ...wrongHook } = state.wrongHook
  if (wrongHook.key === room)
    return { ...state, wrongHook: { ...wrongHook, told: guestId } }
  return told === guestId ? { ...state, wrongHook } : state
}

/** Whether a room can have to do with it: it is open, and kept for nobody. */
const isInUse = (world: World, state: GameState, room: string) =>
  canBeGiven(world, state, room) && !isReserved(world, state, room)

/** Whoever has a room, and hasn't left it for good. */
const havingRoom = ({ guests }: Pick<GameState, "guests">, room: string) =>
  guests.filter((guest) => guest.room === room && guest.plan !== "leave")

/**
 * The hook that the key of a room ends up on: of a room whose guest stays on, best one
 * who is asleep in it, or is at least there. It is null if there is none.
 */
const hookFor = (
  world: World,
  state: GameState,
  key: string,
  config: Config,
): string | null => {
  const today = todayOf(state, config)
  const rankOf = (guest: Guest) =>
    isAsleep(guest) ? 0 : guest.plan === "stay" ? 1 : 2
  const [best] = Object.keys(world.guestRooms)
    .flatMap((hook) => {
      const holder = state.keys[hook]
      if (hook === key || holder === "rack" || holder.kind !== "guest")
        return []
      const guest = state.guests.find(({ id }) => id === holder.id)
      return guest &&
        isStayingOn(guest) &&
        guest.checksOut > today &&
        isInUse(world, state, hook)
        ? [{ hook, rank: rankOf(guest) }]
        : []
    })
    .sort((one, other) => one.rank - other.rank)
  return best?.hook ?? null
}

/** The state with the key of a room on such a hook, or the same one if there is none. */
export const hangWrong = (
  world: World,
  state: GameState,
  key: string,
  config: Config,
): GameState => {
  const isFree = havingRoom(state, key).length === 0
  const hook =
    isFree && isInUse(world, state, key)
      ? hookFor(world, state, key, config)
      : null
  if (hook === null || state.wrongHook) return state
  return {
    ...state,
    keys: { ...state.keys, [key]: "rack" },
    wrongHook: { key, hook },
  }
}

/** The state on a day on which the next guest to check out is in a hurry. */
export const hurryNext = (state: GameState): GameState => ({
  ...state,
  troubles: { ...state.troubles, hurry: true },
})

/** The guests of such a day to try it out: one checks out on it, and all others later. */
export const oneLeaves = (
  _: World,
  state: GameState,
  config: Config,
): GameState => {
  const day = todayOf(state, config)
  return {
    ...state,
    guests: state.guests.map((guest, i) =>
      checkingOutOn(guest, i === 0 ? day : day + 2),
    ),
  }
}

const HURRY = "leavesInAHurry"
const GOODBYES: readonly string[] = [
  "goodbyeHappy",
  "goodbye",
  "goodbyeUnhappy",
]

/**
 * If a guest has checked out in this step, and somebody is to be in a hurry today, it is
 * them. They hang their key up by themselves, also with a player there to take it.
 */
const stepHurry = (
  world: World,
  before: GameState,
  state: GameState,
  config: Config,
): GameState => {
  const { hurry, ...troubles } = state.troubles
  const [paid] = state.payments.slice(before.payments.length)
  if (!hurry || !paid) return state
  const hung = hangWrong(world, state, paid.room, config)
  if (hung === state) return state
  return {
    ...{ ...hung, troubles },
    guests: hung.guests.map((guest) =>
      guest.id === paid.guest && !isTalkedTo(hung.players, guest.id)
        ? { ...guest, says: { line: HURRY, since: state.step } }
        : guest,
    ),
    players: hung.players.map((player) =>
      player.talk?.guest === paid.guest && GOODBYES.includes(player.talk.line)
        ? { ...player, talk: { ...player.talk, line: HURRY } }
        : player,
    ),
  }
}

/** Whether it can stay as it is: see above. */
const staysWrong = (world: World, state: GameState) => {
  const { wrongHook, keys } = state
  if (!wrongHook) return true
  const [own, theirs] = [keys[wrongHook.key], keys[wrongHook.hook]]
  return (
    (own === "rack" || own.kind === "player") &&
    theirs !== "rack" &&
    theirs.kind === "guest" &&
    isInUse(world, state, wrongHook.key) &&
    isInUse(world, state, wrongHook.hook)
  )
}

/** Those who are in their room as somebody comes in there who takes it for theirs. */
const surprisedIn = (world: World, state: GameState, room: string) =>
  havingRoom(state, room).filter(
    ({ plan, doing, place }) =>
      plan === "stay" && isInSuite(world, room, place) && !isUpForMouse(doing),
  )

/** Somebody who drops what they do, or is woken, by a stranger in their room. */
const surprised = (guest: Guest, shouts: boolean, since: number): Guest => {
  const then = goesBackTo(guest.doing)
  return {
    ...{ ...guest, strangerCameIn: true },
    ...(isAsleep(guest) && { doing: { upset: 0 } }),
    ...(then && { doing: { upset: 0, then } }),
    ...(shouts && { says: { line: "whoAreYou", since } }),
  }
}

/**
 * The guests once those sent to the room of somebody else are in it, or whoever had it is
 * gone before that: then they go to the one that their key is for. Who is woken is awake for
 * their meters in the same step.
 */
export const stepSent = (
  world: World,
  before: GameState,
  state: GameState,
): GameState["guests"] => {
  const { step } = state
  return state.guests.reduce((guests, { id, sentTo, plan }) => {
    // Who got the key in their seat gets up from it first: see earlyGuest.ts.
    const isOnWay = plan !== "return" && plan !== "sit"
    if (sentTo === undefined || !isOnWay) return guests
    const now = { ...state, guests }
    const change = (changeOf: (guest: Guest) => Guest) =>
      guests.map((each) => (each.id === id ? changeOf(each) : each))
    if (plan === "walk")
      return havingRoom(now, sentTo).length > 0
        ? guests
        : change(({ sentTo: _, ...guest }) => {
            void _
            return guest
          })
    const wasThere = before.guests.some(
      (each) => each.id === id && each.plan === "inspect",
    )
    if (wasThere) return guests
    const there = surprisedIn(world, now, sentTo)
    const line = there.length > 0 ? "bedIsTaken" : "roomIsTaken"
    return change((guest) => ({
      ...{ ...guest, wrongRoom: true, says: { line, since: step } },
    })).map((each) =>
      there.some((one) => one.id === each.id)
        ? surprised(each, each.id === there[0].id, step)
        : each,
    )
  }, state.guests)
}

/** The state at the end of a step, in which a key may be hung wrong, or be right again. */
export const stepWrongHook = (
  world: World,
  before: GameState,
  state: GameState,
  config: Config,
): GameState => {
  const hurried = stepHurry(world, before, state, config)
  return staysWrong(world, hurried) ? hurried : { ...hurried, wrongHook: null }
}

/** What a tap beside a guest does whom a stranger has walked in on: it says sorry. */
export type ApologyTap = Readonly<{ kind: "apologize"; guest: string }>

/** The guest to whom a player would say so from here. They have to be awake to hear it. */
export const apologyTapOf = (
  world: World,
  { guests }: Pick<GameState, "guests">,
  from: Place,
  config: Config,
): ApologyTap | null => {
  const room = roomAt(world, from)
  const near = guests
    .filter((guest) => guest.strangerCameIn && !isAsleep(guest))
    .filter(({ doing }) => !isUpForMouse(doing))
    .filter(({ place }) => roomAt(world, place) === room)
    .flatMap((guest) => {
      const { id } = guest
      const bodies = [bodyOf(guest, config)]
      // Who is in bed is beside all of it.
      const beds = isInBed(guest)
        ? world.rooms[room].fixtures.filter(({ type }) => type === "bed")
        : []
      return [...bodies, ...beds].map(({ x, y, width, height }) => ({
        ...{ x, y, width, height, id },
      }))
    })
  const guest = nearestInReach(from, near, config)
  return guest ? { kind: "apologize", guest: guest.id } : null
}

/** A player who says so, from the step after this one on. */
export const saysSorryTo = (player: Player, step: number): Player => ({
  ...player,
  said: { choice: "sorryForThat", since: step + 1 },
})

/** The guests once one of them has heard it. It is for all who share their room. */
export const acceptSorry = (
  guests: GameState["guests"],
  { guest: id }: ApologyTap,
  since: number,
): GameState["guests"] => {
  const room = guests.find((guest) => guest.id === id)?.room
  return shared(
    guests,
    guests.map((guest) => {
      if (guest.room !== room || !guest.strangerCameIn) return guest
      const { strangerCameIn: _, ...soothed } = guest
      void _
      const { doing } = soothed
      const isUpset = typeof doing === "object" && "upset" in doing
      return {
        ...soothed,
        ...(isUpset && { doing: { ...doing, upset: 0 } }),
        ...(guest.id === id && { says: { line: "acceptsSorry", since } }),
      }
    }),
  )
}
