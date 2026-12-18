import type { Config } from "./config"
import { DIALOGUE, type LineId } from "./dialogue"
import type { PlayerInput } from "./input"
import { keyCarriedBy } from "./keys"
import type { GameState, Guest, KeyHolder, Player } from "./state"
import type { Rect } from "./world"

/** What a tap at a guest does. */
export type TalkTap = Readonly<{ kind: "talk"; guest: string }>

/** What ending a conversation can do to its guest. */
export type Outcome = Readonly<{ kind: "turnAway"; guest: string }>

/** What a guest can be reached by: a square standing on their feet. */
const bodyOf = ({ place }: Guest, { guestSize }: Config): Rect => ({
  x: place.x - guestSize / 2,
  y: place.y - guestSize,
  width: guestSize,
  height: guestSize,
})

/** Whether anyone is talking to a guest. */
export const isTalkedTo = (players: readonly Player[], guestId: string) =>
  players.some(({ talk }) => talk?.guest === guestId)

/** What a player is being told, if they are talking. */
export const lineTo = (
  { players }: Pick<GameState, "players">,
  playerId: string,
): LineId | null =>
  players.find(({ id }) => id === playerId)?.talk?.line ?? null

/** The guests in a room that nobody is talking to yet, each to be tapped. */
export const talkTapsIn = (
  { guests, players }: GameState,
  map: string,
  config: Config,
): (Rect & Readonly<{ tap: TalkTap }>)[] =>
  guests
    .filter(({ id, place }) => place.map === map && !isTalkedTo(players, id))
    .map((guest) => ({
      ...bodyOf(guest, config),
      tap: { kind: "talk", guest: guest.id },
    }))

/** What a guest says first when someone starts talking to them. */
const greetingOf = ({ plan, moved }: Guest): LineId => {
  if (plan === "wait") return "needsRoom"
  if (plan === "complain") return "complaint"
  return moved ? "reassigned" : "assigned"
}

type Handover = Pick<GameState, "keys" | "guests" | "payments">

/**
 * The room whose key a player's tap at a guest would give them: the one the
 * player carries, if the guest wants a room and nobody has that one.
 */
export const keyToGive = (
  { keys, guests }: Pick<GameState, "keys" | "guests">,
  playerId: string,
  guestId: string,
): string | null => {
  const plan = guests.find(({ id }) => id === guestId)?.plan
  const room = keyCarriedBy(keys, playerId)
  if ((plan !== "wait" && plan !== "complain") || room === undefined) {
    return null
  }
  return guests.some((other) => other.room === room) ? null : room
}

/**
 * Gives a guest the key that `keyToGive` says, and its room. They pay for their
 * first. For another, their old key goes back on the rack.
 */
const handKey = <T extends Handover>(
  state: T,
  playerId: string,
  guest: Guest,
  config: Config,
): T => {
  const { keys, guests, payments } = state
  const room = keyToGive(state, playerId, guest.id)
  if (room === null) return state
  const holder: KeyHolder = { kind: "guest", id: guest.id }
  const settled: Guest = {
    ...guest,
    plan: "walk",
    room,
    moved: guest.room !== null,
  }
  return {
    ...state,
    keys: {
      ...keys,
      ...(guest.room !== null && { [guest.room]: "rack" }),
      [room]: holder,
    },
    guests: guests.map((each) => (each === guest ? settled : each)),
    payments:
      guest.room === null
        ? [...payments, { guest: guest.id, room, amount: config.roomPrice }]
        : payments,
  }
}

/**
 * The state after a player's tap at a guest: they give the key they carry if
 * the guest can have it, and start talking. It changes nothing if someone whose
 * tap was settled before it is talking to the guest now.
 */
export const startTalk = <T extends Handover & Pick<GameState, "players">>(
  state: T,
  playerId: string,
  guestId: string,
  config: Config,
): T => {
  const guest = state.guests.find(({ id }) => id === guestId)
  if (!guest || isTalkedTo(state.players, guestId)) return state
  const given = handKey(state, playerId, guest, config)
  const after = given.guests.find(({ id }) => id === guestId) ?? guest
  const talk = { guest: guestId, line: greetingOf(after) }
  return {
    ...given,
    players: state.players.map((player) =>
      player.id === playerId ? { ...player, talk } : player,
    ),
  }
}

/** A waiting guest goes, and there is nobody to turn away otherwise. */
export const turnAway = <T extends Pick<GameState, "guests">>(
  state: T,
  guestId: string,
): T => {
  const isLeaving = ({ id, plan }: Guest) => id === guestId && plan === "wait"
  return state.guests.some(isLeaving)
    ? { ...state, guests: state.guests.filter((guest) => !isLeaving(guest)) }
    : state
}

/**
 * A step of a player's conversation, and the outcome if it ends with one. A
 * choice on the current line leads to the next line. On a line without choices,
 * a press ends the conversation.
 *
 * A press that comes with a choice only makes that choice. So pressing twice
 * before the screen shows the answer can't skip the answer.
 */
export const stepTalk = (
  player: Player,
  talk: NonNullable<Player["talk"]>,
  { interactPressed, choice }: PlayerInput,
): Readonly<{ player: Player; outcome: Outcome | null }> => {
  const { choices, outcome } = DIALOGUE[talk.line]
  const picked = choices.find(({ id }) => id === choice)
  if (picked) {
    const next = { ...talk, line: picked.next }
    return { player: { ...player, talk: next }, outcome: null }
  }
  if (!interactPressed || choice !== null || choices.length > 0) {
    return { player, outcome: null }
  }
  const { talk: _, ...rest } = player
  void _
  return {
    player: rest,
    outcome: outcome ? { kind: outcome, guest: talk.guest } : null,
  }
}
