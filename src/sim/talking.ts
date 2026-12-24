import { CONFIG, type Config, type HeardFar } from "./config"
import {
  DIALOGUE,
  MASTER_BEDROOM,
  ROOM_5,
  SENTENCE_LENGTHS,
  type ChoiceId,
  type Condition,
  type Line,
  type LineId,
  type SaidId,
} from "./dialogue"
import { roomsInView, shutDoorBetween, shutDoorsBetween } from "./doors"
import { wrongIn } from "./faults"
import { isFirstWaiting } from "./firstGuest"
import type { PlayerInput } from "./input"
import { keyCarriedBy } from "./keys"
import { moodOf, patienceOf, snubOf, type Mood } from "./personalities"
import { isInReach, isWithin } from "./reach"
import { isReserved, type When } from "./reserved"
import { shared } from "./shared"
import type { GameState, Guest, KeyHolder, Player } from "./state"
import { feelingOf } from "./stays"
import { visitorAt } from "./visitor"
import {
  findRoom,
  middleOf,
  roomAt,
  type Place,
  type Rect,
  type World,
} from "./world"

type Talk = NonNullable<Player["talk"]>

/** What a tap at a guest does. */
export type TalkTap = Readonly<{ kind: "talk"; guest: string }>

/**
 * What ending a conversation can do to its guest, and what answering them
 * does: they have been answered, told that the player will be right with them,
 * or were left with no answer.
 */
export type Outcome = Readonly<{
  kind: NonNullable<Line["outcome"]> | "answered" | "told" | "unanswered"
  guest: string
}>

/** What a guest can be reached by: a square standing on their feet. */
export const bodyOf = (
  { place }: Pick<Guest, "place">,
  { guestSize }: Config,
): Rect => ({
  x: place.x - guestSize / 2,
  y: place.y - guestSize,
  width: guestSize,
  height: guestSize,
})

/** Whether anyone is talking to a guest in person, and not on the phone. */
export const isTalkedTo = (players: readonly Player[], guestId: string) =>
  players.some(
    ({ talk }) => talk?.guest === guestId && !DIALOGUE[talk.line].isByPhone,
  )

/** Whether anyone is talking to a guest, also on the phone. */
export const isInTalk = (players: readonly Player[], guestId: string) =>
  players.some(({ talk }) => talk?.guest === guestId)

/**
 * Whether a guest has a room, or one other than some guest. Who leaves doesn't
 * any more, though it is still known which they had.
 */
const isTaken = (
  guests: readonly Guest[],
  room: string | null,
  exceptBy?: string,
) =>
  guests.some(
    (guest) =>
      guest.room === room && guest.plan !== "leave" && guest.id !== exceptBy,
  )

/** What tells which rooms are free, and which of them are ready. */
type Rooms = When &
  Pick<
    GameState,
    "guests" | "fixtures" | "litter" | "bags" | "towels" | "cups" | "linen"
  >

/** A room that a guest could have instead of theirs, at once, if there is one. */
export const otherRoomFor = (world: World, state: Rooms): string | null =>
  Object.keys(world.guestRooms).find(
    (room) =>
      !isTaken(state.guests, room) &&
      !isReserved(world, state, room) &&
      wrongIn(world, state, room) === null,
  ) ?? null

/**
 * The room to offer who asks for one, once somebody has Room 5: not the master
 * bedroom, which has an answer of its own. One that is ready comes first.
 */
export const roomToOffer = (world: World, state: Rooms): string | null => {
  if (!isTaken(state.guests, ROOM_5)) return null
  const free = Object.keys(world.guestRooms).filter(
    (room) => room !== MASTER_BEDROOM && !isTaken(state.guests, room),
  )
  const ready = free.find((room) => wrongIn(world, state, room) === null)
  return ready ?? free[0] ?? null
}

/** Whether no room is left for anybody. */
const isFull = (world: World, guests: readonly Guest[], when: When) =>
  Object.keys(world.guestRooms).every(
    (room) => isTaken(guests, room) || isReserved(world, when, room),
  )

/** The answers that name a room, and which that is as they are given. */
export const OFFERS: Partial<Record<SaidId, typeof roomToOffer>> = {
  ...{ offerOther: otherRoomFor, offerRoom: roomToOffer },
}

/**
 * Whether a condition of an answer to a guest is met. A room is free if nobody
 * else has it. The other conditions are not for one who isn't at the desk: they
 * say what they have to, and go on there.
 */
const isSo = (
  world: World,
  state: GameState,
  guestId: string,
  condition: Condition,
): boolean => {
  // The first guest waits for whichever room is made ready, while there is any.
  const mustStay =
    state.guests.some((each) => each.id === guestId && isFirstWaiting(each)) &&
    !isFull(world, state.guests, state)
  if (condition === "mustStay") return mustStay
  if (condition === "mayLeave") return !mustStay
  if (mustStay) return false
  if (condition === "masterIsFree") {
    return (
      !isTaken(state.guests, MASTER_BEDROOM, guestId) &&
      !isReserved(world, state, MASTER_BEDROOM)
    )
  }
  if (condition === "room5IsFree")
    return !isTaken(state.guests, ROOM_5, guestId)
  if (condition === "hasRoom") return roomToOffer(world, state) !== null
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

/**
 * It is null for someone who isn't talking. The answers are there only once
 * the guest has asked: see `isAsked`. There are none to a line that is answered by
 * itself.
 */
export const toldTo = (
  world: World,
  state: GameState,
  playerId: string,
  config: Config = CONFIG,
): Told | null => {
  const talk = state.players.find(({ id }) => id === playerId)?.talk
  if (!talk) return null
  const isToPick =
    !DIALOGUE[talk.line].answersItself && isAsked(talk, state.step, config)
  const choices = isToPick
    ? choicesFor(world, state, talk).map(({ id }) => id)
    : []
  return { line: talk.line, choices }
}

/**
 * Whether "I'll be right with you" can be said to a line, with the answers that
 * there are to it: not on the phone or as they check out, and the first guest is only
 * told that their room is to be cleaned.
 */
export const canPutOff = ({ line, choices }: Told) => {
  const { isByPhone, answersItself } = DIALOGUE[line]
  return (
    !isByPhone &&
    !answersItself &&
    choices.length > 0 &&
    !choices.includes("cleanFirst")
  )
}

/** Whether a guest stands at the desk in need of something. */
export const isAtFrontDesk = ({ plan }: Pick<Guest, "plan">) =>
  plan === "wait" || plan === "complain" || plan === "checkOut"

/** Whether they came in during play, and wait there for a room: see arrivals.ts. */
export const isNewAtDesk = ({ plan, cameLater }: Guest) =>
  plan === "wait" && cameLater === true

/** Whether they came in during play, and are on their way to the desk, or wait there. */
export const isNewWithoutRoom = (guest: Guest) =>
  isNewAtDesk(guest) || (guest.cameLater === true && guest.plan === "comeIn")

type Standing = Pick<Guest, "plan" | "place">

/** The counter that a guest waits in front of, if they do. */
export const counterOf = (world: World, guest: Standing) => {
  const { place } = guest
  const { counter } = world
  return isAtFrontDesk(guest) &&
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
const isAcross = (world: World, from: Place, guest: Standing) =>
  counterOf(world, guest) !== null && isBehindCounter(world, from)

/** Whether someone could talk to a guest in the same room: beside them, or across the counter. */
export const isInTalkingReach = (
  world: World,
  from: Place,
  guest: Standing,
  config: Config,
) =>
  roomAt(world, guest.place) === roomAt(world, from) &&
  (isInReach(from, bodyOf(guest, config), config) ||
    isAcross(world, from, guest))

/** What comes of a talk that is on its last line, whatever ends it. */
export const outcomeOf = ({ guest, line }: Talk): Outcome | null => {
  const { outcome } = DIALOGUE[line]
  return outcome ? { kind: outcome, guest } : null
}

/** Whether the guest of a talk leaves once it ends. */
export const turnsAway = ({ line }: Talk) =>
  DIALOGUE[line].outcome === "turnAway"

/** On which plans guests have something to talk about. */
const TALKS: readonly Guest["plan"][] = [
  ...(["wait", "walk", "inspect", "stay"] as const),
  ...(["return", "complain", "checkOut"] as const),
]

/**
 * Whether there is anything to talk about with a guest: not once they are leaving,
 * on their way down to do so, or out of their room for a while. Once they have been to bed, they
 * have nothing more to say, nor has who runs from the goose.
 */
export const canTalk = (guest: Guest) => {
  const { plan, doing, bitten } = guest
  return doing === undefined && !bitten && TALKS.includes(plan)
}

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
    const { id } = guest
    if (!canTalk(guest) || isTalkedTo(players, id)) return []
    return isInTalkingReach(world, from, guest, config)
      ? [{ ...bodyOf(guest, config), tap: { kind: "talk", guest: id } }]
      : []
  })

/**
 * What a guest who comes in by day says in place of what tells of a night in the
 * storm, or of sleep.
 */
const TODAY: Partial<Record<LineId, LineId>> = {
  ...{ needsRoom: "needsRoomToday", turnedAway: "turnedAwayToday" },
  ...{ assigned: "assignedToday", reassigned: "reassignedToday" },
  ...{ isBetter: "isBetterToday", settledIn: "settledInToday" },
}
const asSaidBy = ({ cameLater }: Guest, line: LineId): LineId =>
  (cameLater && TODAY[line]) ?? line

/** What a guest from the storm would say first: see `greetingOf`. */
const firstOf = (guest: Guest, config: Config): LineId => {
  const { plan, moved, wrong, answer } = guest
  const mood = moodOf(guest, config)
  const isAgain = answer === "none" || answer === "told"
  if (plan === "checkOut") return isAgain ? "checksOutAgain" : "checksOut"
  if (plan === "wait" && answer === "given") return "waitsForKey"
  if (answer === "letDown" && mood === "calm") return "asksForPromised"
  if (plan === "wait" && mood === "angry") return "needsRoomAngry"
  // Who hears it for the first time still hears why they came.
  if (plan === "wait" && !isAgain) return "needsRoom"
  if (plan === "wait")
    return mood === "impatient" ? "needsRoomImpatient" : "needsRoomAgain"
  if (plan === "complain" && answer === "given") return "asksIfReady"
  if (plan === "complain" && isAgain) return "complaintAgain"
  if (plan === "return" || plan === "complain") return "complaint"
  const isBack = wrong !== null && !moved
  if (plan === "stay") return isBack ? "isBetter" : "settledIn"
  if (moved) return "reassigned"
  return isBack ? "willLookAgain" : "assigned"
}

/**
 * What a guest says first when someone starts talking to them. Thanks for a key
 * are only for the way to its room.
 */
const greetingOf = (guest: Guest, config: Config): LineId =>
  asSaidBy(guest, firstOf(guest, config))

/**
 * A guest who sets off for their room, or for good, with nothing more to ask at
 * the desk.
 */
const setOff = (
  { answer: _, kept: __, ...guest }: Guest,
  plan: "walk" | "leave" = "walk",
): Guest => {
  void [_, __]
  return { ...guest, plan }
}

type Handover = Pick<GameState, "keys" | "guests">

/** The room that is kept for somebody else now, if any. */
export const keptRoomOf = (world: World, when: When): string | undefined =>
  Object.keys(world.guestRooms).find((room) => isReserved(world, when, room))

/**
 * The room whose key a player's tap at a guest would give them: the one the
 * player carries, if the guest wants a room and nobody has that one, nor is it kept.
 */
export const keyToGive = (
  { keys, guests }: Pick<GameState, "keys" | "guests">,
  playerId: string,
  guestId: string,
  kept?: string,
): string | null => {
  const plan = guests.find(({ id }) => id === guestId)?.plan
  const room = keyCarriedBy(keys, playerId)
  if ((plan !== "wait" && plan !== "complain") || room === undefined) {
    return null
  }
  return room === kept || isTaken(guests, room) ? null : room
}

/**
 * Gives a guest the key that `keyToGive` says, and its room. If they had
 * another, its key goes back on the rack. They pay as they check out.
 */
const handKey = <T extends Handover>(
  state: T,
  playerId: string,
  guest: Guest,
  kept: string | undefined,
): T => {
  const { keys, guests } = state
  const room = keyToGive(state, playerId, guest.id, kept)
  if (room === null) return state
  const holder: KeyHolder = { kind: "guest", id: guest.id }
  const settled: Guest = {
    ...setOff(guest),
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
  }
}

/**
 * The state after a player's tap at a guest: they give the key they carry if
 * the guest can have it, and start talking, with a line said from `since`. It
 * changes nothing if someone else whose tap was settled before it is talking to
 * the guest now.
 */
export const startTalk = <T extends Handover & Pick<GameState, "players">>(
  state: T,
  playerId: string,
  guestId: string,
  since: number,
  config: Config,
  kept?: string,
): T => {
  const guest = state.guests.find(({ id }) => id === guestId)
  const others = state.players.filter(({ id }) => id !== playerId)
  if (!guest || isTalkedTo(others, guestId)) return state
  const given = handKey(state, playerId, guest, kept)
  const after = given.guests.find(({ id }) => id === guestId) ?? guest
  const talk = { guest: guestId, line: greetingOf(after, config), since }
  return {
    ...given,
    players: state.players.map((player) =>
      player.id === playerId ? { ...player, talk } : player,
    ),
  }
}

/**
 * Whether a guest has something to say: they want an answer at the desk, and
 * haven't been told to wait for one.
 */
const hasSomethingToSay = (guest: Guest) =>
  isAtFrontDesk(guest) && guest.answer !== "given" && guest.answer !== "told"

/** How far a player is from a guest, squared, so that it is exact. */
const distanceSquared = ({ place }: Player, guest: Guest) => {
  const [dx, dy] = [place.x - guest.place.x, place.y - guest.place.y]
  return dx * dx + dy * dy
}

/**
 * Whether a player is within so many tiles of a guest, with no wall between, as
 * `heardAt` would have it, but in whole numbers, which every browser works out
 * the same.
 */
export const isWithinTiles = (
  world: World,
  doors: GameState["doors"],
  player: Player,
  guest: Guest,
  tiles: number,
  { unitsPerTile }: Config,
) => {
  const room = findRoom(world, player.place)
  const theirs = findRoom(world, guest.place)
  if (room === undefined || theirs === undefined) return false
  if (!roomsInView(world, doors, room).includes(theirs)) return false
  return distanceSquared(player, guest) <= (tiles * unitsPerTile) ** 2
}

/** Whether a player could be talked to now: they aren't busy otherwise. */
const isFree = ({ talk, reads, away, bitten }: Player) =>
  !talk && reads === undefined && !away && !bitten

/**
 * The state after each guest with something to say has started on it with the
 * nearest player who can hear all of it and isn't talking to anyone, or the
 * first listed of the nearest, said from `since`. Who brings a key that the
 * guest can have isn't asked, so that they can give it with a tap. A guest who
 * was left with no answer starts again only with who is within all of earshot
 * again, as that talk ended once its player was out of earshot. One who was
 * told that someone will be right with them waits to be talked to instead.
 */
export const speakUp = <
  T extends Pick<GameState, "players" | "guests" | "doors" | "keys">,
>(
  world: World,
  state: T,
  since: number,
  config: Config,
  kept?: string,
): T =>
  state.guests.reduce((current, guest) => {
    if (!hasSomethingToSay(guest) || isTalkedTo(current.players, guest.id)) {
      return current
    }
    const near = current.players
      .filter(
        (player) =>
          isFree(player) &&
          keyToGive(current, player.id, guest.id, kept) === null &&
          isWithinTiles(
            world,
            current.doors,
            player,
            guest,
            config.earshot.allTiles,
            config,
          ),
      )
      .reduce<Player | null>(
        (best, player) =>
          best && distanceSquared(best, guest) <= distanceSquared(player, guest)
            ? best
            : player,
        null,
      )
    if (!near) return current
    const talk = { guest: guest.id, line: greetingOf(guest, config), since }
    // A press that was still to be a tap or a hold is a hold from now on. Let go,
    // it may have been for the guest, and must do nothing else instead.
    const holds = near.workIn !== undefined && { workIn: 0 }
    return {
      ...current,
      players: current.players.map((player) =>
        player === near ? { ...player, ...holds, talk } : player,
      ),
    }
  }, state)

/** Whether a guest loses patience and leaves while nobody answers them. */
const isImpatient = ({ plan }: Guest) => plan === "wait" || plan === "checkOut"

/** What a guest in each mood calls out, if anything. */
const CALLS = {
  ...{ calm: null, impatient: "callsOut", angry: "callsOutAngry" },
} as const satisfies Record<Mood, LineId | null>

/**
 * The state after each guest who has waited for an answer for too long has called
 * out to whoever is near, also to who is busy, from `since`. They do again after
 * `callEvery` steps, and stop once somebody talks to them.
 */
export const callOut = <
  T extends Pick<GameState, "players" | "guests" | "doors">,
>(
  world: World,
  state: T,
  since: number,
  config: Config,
): T => {
  const { players, doors } = state
  const guests = state.guests.map((guest): Guest => {
    const { says, ...silent } = guest
    const quiet = says ? silent : guest
    if (isTalkedTo(players, guest.id)) return quiet
    if (!isImpatient(guest)) return guest
    if (says && since < says.since + config.callEvery) return guest
    const line = CALLS[moodOf(guest, config)]
    const isHeard = players.some(
      (player) =>
        !player.away &&
        isWithinTiles(world, doors, player, guest, config.callTiles, config),
    )
    return line && isHeard ? { ...guest, says: { line, since } } : quiet
  })
  return { ...state, guests: shared(state.guests, guests) }
}

/**
 * A guest who has been answered at the desk, told that someone will be right
 * with them, or left with no answer. The same state if that is already so.
 */
export const answer = <T extends Pick<GameState, "guests">>(
  state: T,
  guestId: string,
  given: NonNullable<Guest["answer"]>,
): T =>
  state.guests.some(({ id, answer }) => id === guestId && answer !== given)
    ? {
        ...state,
        guests: state.guests.map((guest) =>
          guest.id === guestId ? { ...guest, answer: given } : guest,
        ),
      }
    : state

/**
 * The state after those who wait for the key of a room they were offered have
 * noticed whether there is still one to have. Once others have them all, they
 * want an answer again, and once a room is free, they wait for its key as before.
 */
export const keepPromises = <T extends Pick<GameState, "guests" | "players">>(
  world: World,
  state: T,
  when: When,
): T => {
  const { guests, players } = state
  const [from, to] = isFull(world, guests, when)
    ? (["given", "letDown"] as const)
    : (["letDown", "given"] as const)
  return {
    ...state,
    guests: shared(
      guests,
      guests.map((guest) =>
        guest.plan === "wait" &&
        guest.answer === from &&
        !isTalkedTo(players, guest.id)
          ? { ...guest, answer: to }
          : guest,
      ),
    ),
  }
}

/**
 * A guest who was ignored while they talked, as they are from then on. It costs
 * one who wants a room, or to check out, some of their patience.
 */
export const ignore = <T extends Pick<GameState, "guests">>(
  state: T,
  guestId: string,
  config: Config,
): T => ({
  ...state,
  guests: state.guests.map((guest) => {
    if (guest.id !== guestId) return guest
    const { unanswered } = guest
    const patience = patienceOf(guest, config)
    const snubbed = Math.min(unanswered + snubOf(guest, config), patience)
    return {
      ...guest,
      ignored: true,
      unanswered: isImpatient(guest) ? snubbed : unanswered,
    }
  }),
})

/**
 * A waiting guest sets off for the front door, and there is nobody to turn away
 * otherwise.
 */
export const turnAway = <T extends Pick<GameState, "guests">>(
  state: T,
  guestId: string,
): T => ({
  ...state,
  guests: state.guests.map((guest) =>
    guest.id === guestId && guest.plan === "wait"
      ? setOff(guest, "leave")
      : guest,
  ),
})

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
    guest.id === guestId && guest.plan === "complain" ? setOff(guest) : guest,
  ),
})

/**
 * How many steps a sentence this many characters long stays, as it types out
 * and is read: for the rules and the words over a head alike.
 */
export const sentenceSteps = (length: number, { sentence }: Config) =>
  sentence.steps + sentence.stepsPerCharacter * length

/** How many steps it takes to say a line to its end. */
export const lineSteps = (line: LineId, config: Config): number =>
  Math.ceil(
    SENTENCE_LENGTHS[line].reduce(
      (sum, each) => sum + sentenceSteps(each, config),
      0,
    ),
  )

/** Whether a line said since some step has been said to its end by another. */
export const isSaidBy = (
  { line, since }: NonNullable<Guest["says"]>,
  step: number,
  config: Config,
) => step >= since + lineSteps(line, config)

/** A guest without what they said, if it is one of these lines and said to its end. */
export const withoutSaid = (
  guest: Guest,
  lines: readonly LineId[],
  step: number,
  config: Config,
): Guest => {
  const { says, ...silent } = guest
  const isOver =
    says !== undefined &&
    lines.includes(says.line) &&
    isSaidBy(says, step, config)
  return isOver ? silent : guest
}

/**
 * Whether the line of a talk has had its last sentence said by the step after
 * `step`.
 */
const isSaidOut = (talk: Talk, step: number, config: Config) =>
  isSaidBy(talk, step + 1, config)

/**
 * Whether the guest of a talk has asked their question by `step`: all but the
 * last sentence of the line has been said, and the last has typed out. Only
 * then can it be answered.
 */
export const isAsked = (talk: Talk, step: number, config: Config) => {
  const lengths = SENTENCE_LENGTHS[talk.line]
  const before = lengths
    .slice(0, -1)
    .reduce((sum, each) => sum + sentenceSteps(each, config), 0)
  const typing = config.sentence.stepsPerCharacter * (lengths.at(-1) ?? 0)
  return step >= talk.since + Math.ceil(before + typing)
}

/**
 * Someone whose answer has been over their head for long enough by the step
 * after `step` has it no more.
 */
export const hushed = (player: Player, step: number, config: Config) => {
  const { said, ...rest } = player
  return said && step + 1 >= said.since + config.answerSteps ? rest : player
}

/** How a guest says goodbye, by how they feel. */
const GOODBYES = {
  ...{ happy: "goodbyeHappy", plain: "goodbye", unhappy: "goodbyeUnhappy" },
} as const satisfies Record<ReturnType<typeof feelingOf>, LineId>

/**
 * What a guest says to an answer that leads to a line. Who comes in by day and is
 * turned away from a full inn doesn't blame anybody.
 */
const replyOf = (
  world: World,
  state: GameState,
  guest: Guest | undefined,
  next: LineId,
  config: Config,
) => {
  if (!guest) return next
  if (
    next === "turnedAway" &&
    guest.cameLater &&
    isFull(world, state.guests, state)
  )
    return "turnedAwayFull"
  if (next === "goodbye") return GOODBYES[feelingOf(guest, config)]
  return asSaidBy(guest, next)
}

/** Someone who isn't talking any more, as they were otherwise. */
export const withoutTalk = ({ talk: _, ...rest }: Player): Player => {
  void _
  return rest
}

/** Whether a place is further from the phone at the desk than its cord goes, or in another room. */
const isOffCord = (
  world: World,
  { x, y }: Place,
  { phone, unitsPerTile }: Config,
) => {
  if (!world.phone) return true
  const at = middleOf(world.phone)
  if (roomAt(world, { x, y }) !== roomAt(world, at)) return true
  const [dx, dy] = [x - at.x, y - at.y]
  return dx * dx + dy * dy > (phone.cordTiles * unitsPerTile) ** 2
}

/**
 * A step of a player's conversation, from where they have walked to, and the
 * outcome if it ends with one. Out of earshot of the guest, it ends: with the
 * guest left with no answer, and going on as they were, while it waits for an
 * answer, or else with what comes of the line, as at a press. A choice that is
 * there on the current line, once the guest has asked, answers them: it is said
 * over their head from the step after this one, and the guest's next line
 * from `replySteps` later. A line without any ends by itself once it has been
 * said, and one that `answersItself` is answered then. One whose guest has had enough and leaves, while it waits for an answer,
 * is over too.
 *
 * "I'll be right with you", while answers wait, ends it too, even as they walk
 * out of earshot: it is said over their head, and the guest is told.
 *
 * On the phone it goes by how far they are from that. The guest isn't at the desk,
 * so nothing comes of it for them there, and they can't be told to wait: what they
 * have asked for is seen to in phone.ts.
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
  const { isByPhone, answersItself } = DIALOGUE[talk.line]
  const choices = choicesFor(world, state, talk)
  const ended = {
    player: withoutTalk(player),
    outcome: outcomeOf(talk),
  }
  const guest = state.guests.find(({ id }) => id === talk.guest)
  if (guest?.plan === "leave" && choices.length > 0) return ended
  if (isByPhone && isOffCord(world, player.place, config)) return ended
  const told = { line: talk.line, choices: choices.map(({ id }) => id) }
  if (choice === "rightWithYou" && canPutOff(told)) {
    const said = { choice, since: state.step + 1 } as const
    const told = { kind: "told", guest: talk.guest } as const
    return { player: { ...withoutTalk(player), said }, outcome: told }
  }
  const their = guest?.place ?? visitorAt(world, state, config)?.place
  const isGone =
    !isByPhone &&
    their !== undefined &&
    heardAt(world, state.doors, player.place, their, config) === 0
  if (isGone) {
    // An answer was given: what comes of it does, as at a press.
    if (choices.length === 0) return ended
    // Or the guest is left with no answer.
    return { ...ended, outcome: { kind: "unanswered", guest: talk.guest } }
  }
  const isOpen = answersItself
    ? isSaidOut(talk, state.step, config)
    : isAsked(talk, state.step, config)
  const picked = isOpen
    ? choices.find(({ id }) => answersItself || id === choice)
    : undefined
  if (picked) {
    const since = state.step + 1
    // The guest replies once the answer has been said.
    const next = {
      ...talk,
      line: replyOf(world, state, guest, picked.next, config),
      since: since + config.replySteps,
    }
    const room = OFFERS[picked.id]?.(world, state)
    const said = { choice: picked.id, since, ...(room && { room }) }
    const answered = { kind: "answered", guest: talk.guest } as const
    return {
      player: { ...player, talk: next, said },
      outcome: isByPhone ? null : answered,
    }
  }
  if (choices.length > 0 || !isSaidOut(talk, state.step, config)) {
    return { player, outcome: null }
  }
  return ended
}

/**
 * How much someone at one place hears of something loud at another, from 1, all, to
 * 0, nothing: less the further away it is, and less through each shut door on the
 * way there.
 */
export const heardFar = (
  world: Pick<World, "rooms">,
  doors: Readonly<Record<string, boolean>>,
  listener: Place,
  source: Place,
  { allTiles, noneTiles, throughDoor }: HeardFar,
  unitsPerTile: number,
): number => {
  const [here, there] = [listener, source].map((at) => findRoom(world, at))
  if (here === undefined || there === undefined) return 0
  const shut = shutDoorsBetween(world, doors, here, there)
  if (shut === null) return 0
  const tiles =
    Math.hypot(source.x - listener.x, source.y - listener.y) / unitsPerTile
  const share = (noneTiles - tiles) / (noneTiles - allTiles)
  return throughDoor ** shut * Math.min(1, Math.max(0, share))
}

/**
 * How much someone at one place hears of what is said at another, from 1, all,
 * to 0, nothing: less the further away it is, and nothing through a wall. A
 * room that an open door joins to theirs is in view, and heard. Some lines are
 * shouted: they are heard from further away, and softly through a shut door, or all over the inn. One
 * that is sung is heard as `heardFar` says.
 */
export const heardAt = (
  world: Pick<World, "rooms">,
  doors: Readonly<Record<string, boolean>>,
  listener: Place,
  speaker: Place,
  { earshot, shoutEarshot, alarmEarshot, singing, unitsPerTile }: Config,
  line?: LineId,
): number => {
  const sung = line && DIALOGUE[line].sung
  if (sung) {
    const { heard } = singing
    const far = heardFar(world, doors, listener, speaker, heard, unitsPerTile)
    return sung.isSoft ? heard.softly * far : far
  }
  const isShouted = line !== undefined && DIALOGUE[line].isShouted
  const [here, there] = [findRoom(world, listener), findRoom(world, speaker)]
  if (isShouted === "everywhere" && here !== undefined && there !== undefined)
    return here === there ? 1 : shoutEarshot.throughDoor
  const { allTiles, noneTiles } =
    isShouted === "alarm" ? alarmEarshot : isShouted ? shoutEarshot : earshot
  const [room, theirs] = [here, there]
  if (room === undefined || theirs === undefined) return 0
  const isInView = roomsInView(world, doors, room).includes(theirs)
  if (!isInView && !(isShouted && shutDoorBetween(world, doors, room, theirs)))
    return 0
  const most = isInView ? 1 : shoutEarshot.throughDoor
  const tiles =
    Math.hypot(speaker.x - listener.x, speaker.y - listener.y) / unitsPerTile
  const share = (noneTiles - tiles) / (noneTiles - allTiles)
  return most * Math.min(1, Math.max(0, share))
}
