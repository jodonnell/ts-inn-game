import type { Config } from "./config"
import {
  DIALOGUE,
  SENTENCE_LENGTHS,
  type ChoiceId,
  type Condition,
  type Line,
  type LineId,
} from "./dialogue"
import { roomsInView } from "./doors"
import { wrongIn } from "./faults"
import type { PlayerInput } from "./input"
import { keyCarriedBy } from "./keys"
import { isInReach, isWithin } from "./reach"
import type { GameState, Guest, KeyHolder, Payment, Player } from "./state"
import { findRoom, roomAt, type Place, type Rect, type World } from "./world"

type Talk = NonNullable<Player["talk"]>

/** What a tap at a guest does. */
export type TalkTap = Readonly<{ kind: "talk"; guest: string }>

/** What ending a conversation can do to its guest. */
export type Outcome = Readonly<{
  kind: NonNullable<Line["outcome"]>
  guest: string
}>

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

/** A room that a guest could have instead of theirs, at once, if there is one. */
export const otherRoomFor = (
  world: World,
  state: Pick<GameState, "guests" | "fixtures" | "litter">,
): string | null =>
  Object.keys(world.guestRooms).find(
    (room) =>
      !state.guests.some((guest) => guest.room === room) &&
      wrongIn(world, state, room) === null,
  ) ?? null

/**
 * Whether a condition of an answer to a guest is met. None is for one who isn't
 * at the desk: they say what they have to, and go on there.
 */
const isSo = (
  world: World,
  state: GameState,
  guestId: string,
  condition: Condition,
): boolean => {
  const guest = state.guests.find(({ id }) => id === guestId)
  if (guest?.plan !== "complain" || guest.room === null) return false
  const isReady = wrongIn(world, state, guest.room) === null
  switch (condition) {
    case "isReady":
      return isReady
    case "isNotReady":
      return !isReady
    case "hasOther":
      return otherRoomFor(world, state) !== null
  }
}

/** The choices of the line in a conversation that are there as things are now. */
const choicesFor = (world: World, state: GameState, { guest, line }: Talk) =>
  DIALOGUE[line].choices.filter(
    ({ when }) => !when || isSo(world, state, guest, when),
  )

/** What a player is being told, and the answers they can give to it now. */
export type Told = Readonly<{ line: LineId; choices: readonly ChoiceId[] }>

/** It is null for someone who isn't talking. */
export const toldTo = (
  world: World,
  state: GameState,
  playerId: string,
): Told | null => {
  const talk = state.players.find(({ id }) => id === playerId)?.talk
  if (!talk) return null
  const choices = choicesFor(world, state, talk).map(({ id }) => id)
  return { line: talk.line, choices }
}

/** The counter that a guest waits in front of, if they do. */
export const counterOf = (world: World, { place, plan }: Guest) => {
  const { counter } = world
  return (plan === "wait" || plan === "complain") &&
    counter?.room === roomAt(world, place) &&
    isWithin(place, counter.front)
    ? counter
    : null
}

/** Whether someone there stands behind the counter. */
export const isBehindCounter = (world: World, place: Place) =>
  world.counter?.room === roomAt(world, place) &&
  isWithin(place, world.counter.behind)

/** Whether a guest waits at the counter that someone stands behind. */
const isAcross = (world: World, from: Place, guest: Guest) =>
  counterOf(world, guest) !== null && isBehindCounter(world, from)

/**
 * The guests that a player could talk to from here, each to be tapped: those in
 * reach or across the counter that nobody is talking to yet.
 */
export const talkTapsFrom = (
  world: World,
  { guests, players }: GameState,
  from: Place,
  config: Config,
): (Rect & Readonly<{ tap: TalkTap }>)[] =>
  guests.flatMap((guest) => {
    const { id, place } = guest
    const isElsewhere = roomAt(world, place) !== roomAt(world, from)
    if (isElsewhere || isTalkedTo(players, id)) return []
    const body = bodyOf(guest, config)
    return isInReach(from, body, config) || isAcross(world, from, guest)
      ? [{ ...body, tap: { kind: "talk", guest: id } }]
      : []
  })

/**
 * What a guest says first when someone starts talking to them. Thanks for a key
 * are only for the way to its room, as they tell of money too.
 */
const greetingOf = ({ plan, moved, wrong }: Guest): LineId => {
  if (plan === "wait") return "needsRoom"
  if (plan === "return" || plan === "complain") return "complaint"
  const isBack = wrong !== null && !moved
  if (plan === "stay") return isBack ? "isBetter" : "settledIn"
  if (moved) return "reassigned"
  return isBack ? "willLookAgain" : "assigned"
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

/** What a guest has paid in all, less what they were given back. */
export const paidBy = (payments: readonly Payment[], guestId: string) =>
  payments
    .filter(({ guest }) => guest === guestId)
    .reduce((sum, { amount }) => sum + amount, 0)

/** What a guest was given back when they last got another room, if anything. */
export const gotBackBy = (payments: readonly Payment[], guestId: string) => {
  const last = payments.findLast(({ guest }) => guest === guestId)
  return last && last.amount < 0 ? -last.amount : 0
}

/**
 * Gives a guest the key that `keyToGive` says, and its room. They pay what it
 * costs. If they had another, its key goes back on the rack, and they only pay
 * the difference, or get it back.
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
  const amount = config.roomPrices[room] - paidBy(payments, guest.id)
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
      amount === 0
        ? payments
        : [...payments, { guest: guest.id, room, amount }],
  }
}

/**
 * The state after a player's tap at a guest: they give the key they carry if
 * the guest can have it, and start talking, with a line said from `since`. It
 * changes nothing if someone whose tap was settled before it is talking to the
 * guest now.
 */
export const startTalk = <T extends Handover & Pick<GameState, "players">>(
  state: T,
  playerId: string,
  guestId: string,
  since: number,
  config: Config,
): T => {
  const guest = state.guests.find(({ id }) => id === guestId)
  if (!guest || isTalkedTo(state.players, guestId)) return state
  const given = handKey(state, playerId, guest, config)
  const after = given.guests.find(({ id }) => id === guestId) ?? guest
  const talk = { guest: guestId, line: greetingOf(after), since }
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

/** A guest who could choose their room is one who was asked from then on. */
export const letChoose = <T extends Pick<GameState, "guests">>(
  state: T,
  guestId: string,
): T => ({
  ...state,
  guests: state.guests.map((guest) =>
    guest.id === guestId ? { ...guest, asked: true } : guest,
  ),
})

/** A guest who complains goes to their room again, and looks at it anew. */
export const sendBack = <T extends Pick<GameState, "guests">>(
  state: T,
  guestId: string,
): T => ({
  ...state,
  guests: state.guests.map((guest) =>
    guest.id === guestId && guest.plan === "complain"
      ? { ...guest, plan: "walk" }
      : guest,
  ),
})

/**
 * How many steps a sentence this many characters long stays, as it types out
 * and is read: for the rules and the words over a head alike.
 */
export const sentenceSteps = (length: number, { sentence }: Config) =>
  sentence.steps + sentence.stepsPerCharacter * length

/**
 * Whether the line of a talk has had its last sentence said by the step after
 * `step`, as long as it takes in any language: see `SENTENCE_LENGTHS`.
 */
const isSaidOut = (
  { payments }: GameState,
  { guest, line, since }: Talk,
  step: number,
  config: Config,
) => {
  const isPaidBack = line === "reassigned" && gotBackBy(payments, guest) > 0
  const lengths = SENTENCE_LENGTHS[isPaidBack ? "paidBack" : line]
  const steps = lengths.reduce(
    (sum, each) => sum + sentenceSteps(each, config),
    0,
  )
  return step + 1 >= since + Math.ceil(steps)
}

/**
 * Someone whose answer has been over their head for long enough by the step
 * after `step` has it no more.
 */
export const hushed = (player: Player, step: number, config: Config) => {
  const { said, ...rest } = player
  return said && step + 1 >= said.since + config.answerSteps ? rest : player
}

/** Someone who isn't talking any more, as they were otherwise. */
const withoutTalk = ({ talk: _, ...rest }: Player): Player => {
  void _
  return rest
}

/**
 * A step of a player's conversation, from where they have walked to, and the
 * outcome if it ends with one. Out of earshot of the guest, it ends: with no
 * answer and no outcome, and the guest going on as they were, while it waits
 * for an answer, or else with what comes of the line, as at a press. A choice
 * that is there on the current line leads to the next line, said from the step
 * after this one, and is said over their head from then. A line without any
 * ends by itself once it has been said.
 *
 * A press that comes with a choice only makes that choice. So pressing twice
 * before the screen shows the answer can't skip the answer.
 */
export const stepTalk = (
  world: World,
  state: GameState,
  player: Player,
  talk: Talk,
  { choice }: PlayerInput,
  config: Config,
): Readonly<{ player: Player; outcome: Outcome | null }> => {
  const { outcome } = DIALOGUE[talk.line]
  const choices = choicesFor(world, state, talk)
  const ended = {
    player: withoutTalk(player),
    outcome: outcome ? { kind: outcome, guest: talk.guest } : null,
  }
  const guest = state.guests.find(({ id }) => id === talk.guest)
  const isGone =
    guest !== undefined &&
    heardAt(world, state.doors, player.place, guest.place, config) === 0
  if (isGone) {
    // An answer was given: what comes of it does, as at a press.
    return choices.length > 0 ? { ...ended, outcome: null } : ended
  }
  const picked = choices.find(({ id }) => id === choice)
  if (picked) {
    const since = state.step + 1
    const next = { ...talk, line: picked.next, since }
    const said = { choice: picked.id, since }
    return { player: { ...player, talk: next, said }, outcome: null }
  }
  if (choices.length > 0 || !isSaidOut(state, talk, state.step, config)) {
    return { player, outcome: null }
  }
  return ended
}

/**
 * How much someone at one place hears of what is said at another, from 1, all,
 * to 0, nothing: less the further away it is, and nothing through a wall. A
 * room that an open door joins to theirs is in view, and heard.
 */
export const heardAt = (
  world: Pick<World, "rooms">,
  doors: Readonly<Record<string, boolean>>,
  listener: Place,
  speaker: Place,
  { earshot: { allTiles, noneTiles }, unitsPerTile }: Config,
): number => {
  const room = findRoom(world, listener)
  const theirs = findRoom(world, speaker)
  if (room === undefined || theirs === undefined) return 0
  if (!roomsInView(world, doors, room).includes(theirs)) return 0
  const tiles =
    Math.hypot(speaker.x - listener.x, speaker.y - listener.y) / unitsPerTile
  return Math.min(1, Math.max(0, (noneTiles - tiles) / (noneTiles - allTiles)))
}
