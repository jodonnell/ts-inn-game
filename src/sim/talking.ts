import { moneyOf } from "./money"
import { hasBetterBed } from "./betterBeds"
import { isClaimant, isTrueProof, PROOF_LINES, refuseRival } from "./claims"
import { COMES_FOR_ROOM, roomAskedFor, roomBookedFor } from "./booked"
import { CONFIG, type CallerId, type Config } from "./config"
import {
  DIALOGUE,
  MASTER_BEDROOM,
  ROOM_5,
  type ChoiceId,
  type Condition,
  type Line,
  type LineId,
  type SaidId,
} from "./dialogue"
import { upFromSeat } from "./days"
import { hasDone } from "./stories/deeds"
import { withCast } from "./stories/cast"
import { withStaff } from "./stories/staff"
import { isOffFeet } from "./beds"
import { caughtLineOf } from "./cheese"
import { canBeAsked } from "./confronting"
import { wrongIn } from "./faults"
import { isHoldingOut } from "./holdingOut"
import { isFirstWaiting } from "./firstGuest"
import type { PlayerInput } from "./input"
import { keysCarriedBy } from "./keys"
import { answerOf } from "./plumberTalk"
import { hasMessages, messageLineOf } from "./messages"
import { hasLoot } from "./loot"
import { moodOf, patienceOf, snubOf, type Mood } from "./personalities"
import { ownLineOf } from "./named"
import { turnedAwayFor } from "./ostranders"
import { distanceSquared } from "./reach"
import { isKept, isKeptFor, isReserved } from "./reserved"
import { withoutBooking } from "./setOff"
import { shared, replaced, withChanged, withChanges } from "./shared"
import type { GameState, Guest, KeyHolder, Player, Want } from "./state"
import { feelingOf } from "./stays"
import { visitorAt } from "./visitor"
import { middleOf, roomAt, type Place, type Rect, type World } from "./world"
import { sentenceSteps, isSaidBy } from "./speech"
import { isWithinTiles, heardAt } from "./hearing"
import { canBeGiven } from "./openRooms"
import {
  canBeKept,
  isTaken,
  otherRoomFor,
  roomForSale,
  roomInstead,
  roomToOffer,
  isFull,
  isHad,
  type WhenOpen,
} from "./freeRooms"
import { goesToWith, hookWith } from "./wrongHook"
import {
  bodyOf,
  isTalkedTo,
  isAtFrontDesk,
  isInTalkingReach,
  isWaitingSeated,
} from "./standing"

type Talk = NonNullable<Player["talk"]>

/** What a tap at a guest does. */
export type TalkTap = Readonly<{ kind: "talk"; guest: string }>

/**
 * What ending a conversation can do to its guest, and what answering them
 * does: they have been answered, told that the player will be right with them,
 * or were left with no answer. On the phone, a room is kept for who asks for one. Or it is
 * said whether the room is theirs that they and another have booked: see claims.ts.
 */
export type Outcome = Readonly<{
  kind:
    | NonNullable<Line["outcome"]>
    | "answered"
    | "told"
    | "unanswered"
    | "keeps"
    | "ruleFor"
    | "ruleAgainst"
  guest: string
  /** The room that an answer has named to them, as theirs. */
  room?: string
}>

/** The answers that name a room, and which that is as they are given. */
export const OFFERS: Partial<
  Record<SaidId, (world: World, state: GameState) => string | null>
> = {
  ...{ offerOther: otherRoomFor, offerRoom: roomToOffer },
  keepRoom: (_, state) => roomAskedFor(state),
  giveBooked: (_, state) => state.bookings.kept?.room ?? null,
  ...{ offerInstead: roomInstead, sellRoom: roomForSale },
}

/** Those that always name the same room, with what a night in it costs. */
export const FIXED_OFFERS = {
  ...{ offerRoom5: ROOM_5, offerMaster: MASTER_BEDROOM },
} as const satisfies Partial<Record<SaidId, string>>

/** That there is a room for somebody who has none. */
const OF_ROOMS: readonly Condition[] = [
  ...(["masterIsFree", "room5IsFree", "hasRoom"] as const),
]

/** The room that an answer gives a guest to know as theirs, if any. */
const roomNamedBy = (
  world: World,
  state: GameState,
  choice: SaidId,
): string | null => {
  if (choice === "letThemChoose") return MASTER_BEDROOM
  const fixed: Partial<Record<SaidId, string>> = FIXED_OFFERS
  return fixed[choice] ?? OFFERS[choice]?.(world, state) ?? null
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
  if (condition === "hasEarring")
    return hasDone(state, "affair-1", "earringKept")
  if (condition === "canPayBack")
    return moneyOf(state) >= CONFIG.stories.affair.pay.silence
  if (condition === "canKeep") {
    const room = roomAskedFor(state)
    return room !== null && canBeKept(world, state, room)
  }
  // The first guest waits for whichever room is made ready, while there is any.
  const mustStay =
    state.guests.some((each) => each.id === guestId && isFirstWaiting(each)) &&
    !isFull(world, state.guests, state)
  // Who has booked a room is told of that one, and no other while nobody has it.
  const booked = roomBookedFor(state, guestId)
  const hasTheirs = booked !== null && !isTaken(state.guests, booked, guestId)
  if (condition === "hasBooked") return hasTheirs
  if (condition === "mustStay") return mustStay
  if (condition === "mayLeave") return !mustStay
  if (mustStay || (hasTheirs && OF_ROOMS.includes(condition))) return false
  if (condition === "masterIsFree") {
    return (
      !isTaken(state.guests, MASTER_BEDROOM, guestId) &&
      canBeGiven(world, state, MASTER_BEDROOM) &&
      !isReserved(world, state, MASTER_BEDROOM)
    )
  }
  if (condition === "room5IsFree")
    return (
      !isTaken(state.guests, ROOM_5, guestId) &&
      canBeGiven(world, state, ROOM_5) &&
      !isReserved(world, state, ROOM_5) &&
      // Another that is ready goes before it. Who says that it is theirs can still have it.
      (isTaken(state.guests, ROOM_5) || roomToOffer(world, state) === null)
    )
  if (condition === "hasRoom") return roomToOffer(world, state) !== null
  const guest = state.guests.find(({ id }) => id === guestId)
  if (condition === "isForSale")
    return guest?.bids !== undefined && isKept(state, guest.bids)
  if (
    condition === "isKept" ||
    condition === "isSold" ||
    condition === "hasInstead"
  ) {
    const isTheirs = guest !== undefined && isKeptFor(state, guest)
    if (condition === "isKept") return isTheirs
    if (condition === "isSold") return !isTheirs
    return !isTheirs && roomInstead(world, state) !== null
  }
  if (condition === "claimedIsFree")
    return (
      guest?.claims !== undefined && !isHad(state.guests, guest.claims.room)
    )
  if (condition === "hasOrdered") return guest?.breakfast !== undefined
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
export const choicesFor = (
  world: World,
  state: GameState,
  { guest, line }: Talk,
) =>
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
 * told that their room is to be cleaned. Who asks for a shower can be told to wait as it is.
 */
export const canPutOff = ({ line, choices }: Told) => {
  const { isByPhone, isStopped, answersItself, isMessage } = DIALOGUE[line]
  return (
    !isByPhone &&
    !isMessage &&
    !isStopped &&
    !answersItself &&
    choices.length > 0 &&
    !choices.includes("notYet") &&
    !choices.includes("cleanFirst")
  )
}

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
  ...(["return", "complain", "checkOut", "ask", "plumb", "asks"] as const),
]

/** Whether a story has them say something, which waits until they have a room. */
const hasToTell = ({ toTell, plan }: Guest) =>
  toTell !== undefined && plan !== "wait" && plan !== "comeIn"

/**
 * Whether there is anything to talk about with a guest: not once they are leaving,
 * on their way down to do so, or out of their room for a while. Once they have been to bed, they
 * have nothing more to say, but for who won't leave, nor has who runs from the goose.
 */
export const canTalk = (guest: Guest, feud: GameState["feud"] = null) => {
  if (hasMessages(feud, guest) && !guest.bitten) return true
  if (hasToTell(guest)) return !isOffFeet(guest) && !guest.bitten
  const { plan, doing, bitten } = guest
  if (isWaitingSeated(guest)) return !bitten
  const isAtEase =
    doing === undefined || (doing === "working" && isHoldingOut(guest))
  return isAtEase && !bitten && TALKS.includes(plan)
}

/**
 * The guests that a player could talk to from here, each to be tapped: those in
 * reach or across the counter that nobody is talking to yet.
 */
export const talkTapsFrom = (
  world: World,
  { guests, players, feud }: GameState,
  from: Place,
  config: Config,
): (Rect & Readonly<{ tap: TalkTap }>)[] =>
  guests.flatMap((guest) => {
    const { id } = guest
    if (!canTalk(guest, feud) || isTalkedTo(players, id)) return []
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
/** The same by one of them who has phoned the day before. */
const saidByBooked = (who: CallerId, line: LineId): LineId | undefined => {
  if (line === "needsRoom") return COMES_FOR_ROOM[who]
  return line === "turnedAway" ? "turnedAwayBooked" : undefined
}
const asSaidBy = (guest: Guest, line: LineId): LineId => {
  const { cameLater, wet, booked, desperate } = guest
  const own = ownLineOf(guest, line) ?? (booked && saidByBooked(booked, line))
  if (own || !cameLater) return own ?? line
  if (line === "needsRoom" && desperate) return "begsForRoom"
  // The road is under water only for who has just come in from the rain.
  if (line === "needsRoom" && !wet) return "needsRoomByDay"
  return TODAY[line] ?? line
}

/** What who comes down to ask for something says: see stuckBellAsks.ts. */
const ASKS_AT_DESK = {
  towel: "asksForTowelAtDesk",
  toilet: "toiletBlockedAtDesk",
  coffee: "asksForCoffeeAtDesk",
  bin: "binIsFullAtDesk",
  cobweb: "cobwebAtDesk",
  sheets: "asksForSheetsAtDesk",
} as const satisfies Record<Want, LineId>

/** What a guest from the storm would say first: see `greetingOf`. */
const firstOf = (guest: Guest, config: Config): LineId => {
  const { plan, moved, wrong, answer, wants, bids, reserves } = guest
  if (guest.plumber) return plan === "plumb" ? "plumberAtWork" : "plumberOffers"
  const { sentTo } = guest
  if (sentTo && plan !== "walk") return "talksAtDesk"
  if (plan === "wait" && guest.wrongRoom && !answer) return "wasInWrongRoom"
  const caught = caughtLineOf(guest)
  if (caught) return caught
  if (canBeAsked(guest)) return "whatIsIt"
  const mood = moodOf(guest, config)
  const isAgain = answer === "none" || answer === "told"
  if (plan === "ask" && guest.asks) return ASKS_AT_DESK[guest.asks]
  if (isHoldingOut(guest))
    return wants?.what === "coffee" ? "holdsOutForCoffee" : "holdsOutForTowel"
  if (isWaitingSeated(guest)) return "waitsSeated"
  if (guest.early && plan === "wait" && !answer) return "needsRoomEarly"
  if (guest.claims && answer !== "given")
    return guest.claims.sitsIn ? "sitsIn" : "bookedRoom"
  if (plan === "asks") return "asksToShower"
  if (plan === "checkOut" && guest.trainAt !== undefined) return "needsTrain"
  if (plan === "checkOut") return isAgain ? "checksOutAgain" : "checksOut"
  if (plan === "wait" && answer === "given") return "waitsForKey"
  if (plan === "wait" && reserves !== undefined)
    return answer ? "asksForReservedAgain" : "asksForReserved"
  if (plan === "wait" && bids !== undefined && answer !== "letDown")
    return isAgain ? "bidsAgain" : "bidsForRoom"
  if (answer === "letDown" && mood === "calm") return "asksForPromised"
  if (plan === "wait" && mood === "angry") return "needsRoomAngry"
  // Who hears it for the first time still hears why they came.
  if (plan === "wait" && !isAgain)
    return guest.look === config.keepsakes.look ? "comesToDie" : "needsRoom"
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
export const greetingOf = (guest: Guest, config: Config): LineId =>
  hasToTell(guest) ? guest.toTell! : asSaidBy(guest, firstOf(guest, config))

/**
 * A guest who sets off for their room, or for good, with nothing more to ask at
 * the desk.
 */
export const setOff = (
  { early: _, ...guest }: Guest,
  plan: "walk" | "leave" | "plumb" = "walk",
): Guest => {
  void _
  return { ...withoutBooking(guest), plan }
}

type Handover = Pick<
  GameState,
  "keys" | "guests" | "closedRooms" | "bookings" | "wrongHook"
>

/**
 * The room whose key a player's tap at a guest would give them: the first that the
 * player carries, if the guest wants a room, which nobody has, and is neither closed nor
 * kept for anybody else. That goes by the key, also if it hung on the hook of another: see
 * `hookWith`.
 */
export const keyToGive = (
  { keys, guests, closedRooms, bookings }: Handover,
  playerId: string,
  guestId: string,
  kept: readonly string[] = [],
): string | null => {
  const guest = guests.find(({ id }) => id === guestId)
  const isForOne =
    guest !== undefined &&
    !guest.plumber &&
    (guest.plan === "wait" ||
      guest.plan === "complain" ||
      isWaitingSeated(guest))
  if (!isForOne) return null
  const { reserves, claims } = guest
  const theirs = roomBookedFor({ bookings }, guestId) ?? reserves
  return (
    keysCarriedBy(keys, playerId).find(
      (room) =>
        // Who has booked one takes no other, unless they have sat in for it.
        (!claims || claims.sitsIn || claims.room === room) &&
        (!kept.includes(room) || room === theirs) &&
        !closedRooms.includes(room) &&
        !(claims?.room === room ? isHad(guests, room) : isTaken(guests, room)),
    ) ?? null
  )
}

/**
 * Gives a guest the key that `keyToGive` says, and its room. If they had
 * another, its key goes back on the rack. They pay as they check out.
 */
const handKey = <T extends Handover & Pick<GameState, "innOwns">>(
  state: T,
  playerId: string,
  guest: Guest,
  kept: readonly string[],
): T => {
  const { keys, guests } = state
  const room = keyToGive(state, playerId, guest.id, kept)
  if (room === null) return state
  const holder: KeyHolder = { kind: "guest", id: guest.id }
  const { fineBed: _, ...before } = isWaitingSeated(guest)
    ? upFromSeat(setOff(guest))
    : setOff(guest)
  void _
  const goesTo = goesToWith(state, room, guest.id)
  const settled: Guest = {
    ...before,
    room,
    ...(hasBetterBed(state, room) && { fineBed: true }),
    ...(goesTo !== room && { sentTo: goesTo }),
    moved: guest.room !== null,
  }
  return {
    ...state,
    keys: {
      ...keys,
      ...(guest.room !== null && { [guest.room]: "rack" }),
      [room]: holder,
    },
    guests: replaced(guests, guest, settled),
    ...(hookWith(state, room) !== room && { wrongHook: null }),
  }
}

/**
 * The state after a player's tap at a guest: they give the key they carry if
 * the guest can have it, and start talking, with a line said from `since`. It
 * changes nothing if someone else whose tap was settled before it is talking to
 * the guest now.
 */
export const startTalk = <
  T extends Handover & Pick<GameState, "players" | "innOwns" | "feud">,
>(
  state: T,
  playerId: string,
  guestId: string,
  since: number,
  config: Config,
  kept: readonly string[] = [],
): T => {
  const guest = state.guests.find(({ id }) => id === guestId)
  const others = state.players.filter(({ id }) => id !== playerId)
  if (!guest || isTalkedTo(others, guestId)) return state
  const handed = handKey(state, playerId, guest, kept)
  // Who gets another room leaves that one to whoever has it, or still wants it.
  const isSettled = isClaimant(guest) && isHad(handed.guests, guest.claims.room)
  const given = isSettled
    ? { ...handed, guests: refuseRival(handed.guests, guest, since) }
    : handed
  const after = given.guests.find(({ id }) => id === guestId) ?? guest
  const line = hasMessages(state.feud, after)
    ? messageLineOf(state.feud, guestId)
    : greetingOf(after, config)
  const talk = { guest: guestId, line, since }
  return {
    ...given,
    players: withChanged(state.players, playerId, (player) => ({
      ...player,
      talk,
    })),
  }
}

/**
 * Whether a guest has something to say: they want an answer at the desk, and
 * haven't been told to wait for one.
 */
const hasSomethingToSay = (guest: Guest) =>
  isAtFrontDesk(guest) && guest.answer !== "given" && guest.answer !== "told"

/** Whether a player could be talked to now: they aren't busy otherwise, nor reek. */
const isFree = ({ talk, reads, away, bitten, reeks, inBed }: Player) =>
  !talk &&
  reads === undefined &&
  inBed === undefined &&
  !away &&
  !bitten &&
  !reeks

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
  T extends Handover & Pick<GameState, "players" | "doors">,
>(
  world: World,
  state: T,
  since: number,
  config: Config,
  kept: readonly string[] = [],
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
          best &&
          distanceSquared(best.place, guest.place) <=
            distanceSquared(player.place, guest.place)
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
const isImpatient = ({ plan, claims }: Guest) =>
  (plan === "wait" && !claims?.sitsIn) || plan === "checkOut"

const silenced = ({ says: _, ...guest }: Guest): Guest => {
  void _
  return guest
}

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
    const { says } = guest
    const isInTalk = isTalkedTo(players, guest.id)
    if (isInTalk ? !says : !isImpatient(guest)) return guest
    const quiet = says ? silenced(guest) : guest
    if (isInTalk) return quiet
    if (says && since < says.since + config.callEvery) return guest
    const line =
      guest.trainAt === undefined ? CALLS[moodOf(guest, config)] : "callsTrain"
    const isHeard = players.some(
      (player) =>
        !player.away &&
        isWithinTiles(world, doors, player, guest, config.callTiles, config),
    )
    return line && isHeard ? { ...guest, says: { line, since } } : quiet
  })
  return withChanges<Pick<GameState, "guests">>(state, {
    guests: shared(state.guests, guests),
  }) as T
}

/**
 * A guest who has been answered at the desk, told that someone will be right
 * with them, or left with no answer. The same state if that is already so, or if they
 * aren't there, or they ask for
 * something elsewhere, which is not kept.
 */
export const answer = <T extends Pick<GameState, "guests">>(
  state: T,
  guestId: string,
  given: NonNullable<Guest["answer"]>,
): T =>
  // Who has left the desk in the same step is past that.
  state.guests.some(
    (guest) =>
      guest.id === guestId &&
      guest.plan !== "asks" &&
      guest.answer !== given &&
      guest.plan !== "leave" &&
      isAtFrontDesk(guest),
  )
    ? {
        ...state,
        guests: withChanged(state.guests, guestId, (guest) => ({
          ...guest,
          answer: given,
        })),
      }
    : state

/**
 * The state after those who wait for the key of a room they were offered have
 * noticed whether there is still one to have. Once others have them all, they
 * want an answer again, and once a room is free, they wait for its key as before. A room
 * that is reserved is there for who has done so.
 */
export const keepPromises = <T extends Pick<GameState, "guests" | "players">>(
  world: World,
  state: T,
  when: WhenOpen,
): T => {
  const { guests, players } = state
  const answered = guests.map((guest) => {
    const { plan, answer, claims, early } = guest
    if (plan !== "wait" || !answer) return guest
    // The room that they booked is kept for them.
    if (claims && !claims.sitsIn) return guest
    // Who came far too early sits down to wait for one: see earlyGuest.ts.
    if (early || isTalkedTo(players, guest.id)) return guest
    const [from, to] =
      isFull(world, guests, when, guest.id) && !isKeptFor(when, guest)
        ? (["given", "letDown"] as const)
        : (["letDown", "given"] as const)
    return answer === from ? { ...guest, answer: to } : guest
  })
  return withChanges<Pick<GameState, "guests">>(state, {
    guests: shared(guests, answered),
  }) as T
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
  guests: withChanged(state.guests, guestId, (guest) => {
    // They only want to be left in peace.
    if (isHoldingOut(guest)) return guest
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
 * A waiting guest sets off for the front door, as does a plumber at work. There is nobody
 * to turn away otherwise.
 */
export const turnAway = <T extends Pick<GameState, "guests">>(
  state: T,
  guestId: string,
): T => ({
  ...state,
  guests: withChanged(state.guests, guestId, (guest) =>
    guest.plan === "wait" || guest.plan === "plumb"
      ? setOff(guest, "leave")
      : guest,
  ),
})

/** A plumber at the desk sets off for the toilets: see plumber.ts. */
export const letWork = <T extends Pick<GameState, "guests">>(
  state: T,
  guestId: string,
): T => ({
  ...state,
  guests: withChanged(state.guests, guestId, (guest) =>
    guest.plumber && guest.plan === "wait" ? setOff(guest, "plumb") : guest,
  ),
})

/** A guest who could choose their room is one who was asked from then on. */
export const letChoose = <T extends Pick<GameState, "guests">>(
  state: T,
  guestId: string,
): T => ({
  ...state,
  guests: withChanged(state.guests, guestId, (guest) => ({
    ...guest,
    asked: true,
  })),
})

/** A guest who complains goes to their room again, and looks at it anew. */
export const sendBack = <T extends Pick<GameState, "guests">>(
  state: T,
  guestId: string,
): T => ({
  ...state,
  guests: withChanged(state.guests, guestId, (guest) =>
    guest.plan === "complain" ? setOff(guest) : guest,
  ),
})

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
  const lengths = DIALOGUE[talk.line].sentences
  const before = lengths
    .slice(0, -1)
    .reduce((sum, each) => sum + sentenceSteps(each, config), 0)
  const typing = config.sentence.stepsPerCharacter * (lengths.at(-1) ?? 0)
  return step >= talk.since + Math.ceil(before + typing)
}

/** How a guest says goodbye, by how they feel. */
const GOODBYES = {
  ...{ happy: "goodbyeHappy", plain: "goodbye", unhappy: "goodbyeUnhappy" },
} as const satisfies Record<ReturnType<typeof feelingOf>, LineId>

/** The line that asking for a proof leads to, in place of that of their own. */
const SHOWN = DIALOGUE.bookedRoom.choices[0].next

/** What it does to say something to who has booked the same room as another. */
const doneBy = (picked: ChoiceId) => {
  if (picked === "showProof") return null
  if (picked === "roomIsYours") return "ruleFor"
  return picked === "notYourRoom" ? "ruleAgainst" : "answered"
}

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
  if (guest.plumber) return answerOf(guest.plumber, next)
  if (
    next === "turnedAway" &&
    guest.cameLater &&
    !guest.booked &&
    isFull(world, state.guests, state)
  )
    return turnedAwayFor(state.guests, guest) ?? "turnedAwayFull"
  const { claims } = guest
  if (claims && next === SHOWN) return PROOF_LINES[claims.proof]
  if (claims && next === "concedes" && isTrueProof(claims.proof))
    return "sitsDown"
  if (next === "goodbye" && guest.trainAt !== undefined) return "offToTrain"
  if (next === "isInsulted" && hasLoot(guest)) return "isCaught"
  if (next === "goodbye" && hasLoot(guest)) return "goodbyeWithLoot"
  if (next === "goodbye")
    return asSaidBy(guest, GOODBYES[feelingOf(guest, config)])
  return asSaidBy(guest, next)
}

/** Someone who isn't talking any more, as they were otherwise. */
export const withoutTalk = ({ talk: _, ...rest }: Player): Player => {
  void _
  return rest
}

/** How far from the phone at the desk its cord goes, in tiles. */
const cordTilesOf = (
  { innOwns }: Pick<GameState, "innOwns">,
  { phone, innShop }: Config,
): number =>
  innOwns.includes("longCord") ? innShop.longCord.tiles : phone.cordTiles

/** Whether a place is further from the phone at the desk than its cord goes, or in another room. */
const isOffCord = (
  world: World,
  state: GameState,
  place: Place,
  config: Config,
) => {
  if (!world.phone) return true
  const at = middleOf(world.phone)
  if (roomAt(world, place) !== roomAt(world, at)) return true
  return (
    distanceSquared(place, at) >
    (cordTilesOf(state, config) * config.unitsPerTile) ** 2
  )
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
 * have asked for is seen to in phone.ts. Only a room that is promised is kept: see
 * bookings.ts. Nor does anything for one who was only stopped on
 * their way, and has no answer coming: see confronting.ts.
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
  const { isByPhone, isStopped, answersItself, isMessage } = DIALOGUE[talk.line]
  const choices = choicesFor(world, state, talk)
  const ended = {
    player: withoutTalk(player),
    outcome: outcomeOf(talk),
  }
  const guest = withStaff(withCast(state)).guests.find(
    ({ id }) => id === talk.guest,
  )
  if (guest?.plan === "leave" && choices.length > 0 && !isStopped) return ended
  if (isByPhone && isOffCord(world, state, player.place, config)) return ended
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
    if (choices.length === 0 || isMessage || isStopped) return ended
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
    const kind = isByPhone ? null : doneBy(picked.id)
    const named = roomNamedBy(world, state, picked.id)
    const keeps = { kind: "keeps", guest: talk.guest } as const
    const byPhone = picked.id === "keepRoom" ? keeps : null
    return {
      player: { ...player, talk: next, said },
      outcome:
        isByPhone || isStopped
          ? byPhone
          : !isMessage && kind
            ? {
                ...{ kind, guest: talk.guest },
                ...(named && { room: named }),
              }
            : null,
    }
  }
  if (choices.length > 0 || !isSaidOut(talk, state.step, config)) {
    return { player, outcome: null }
  }
  return ended
}
