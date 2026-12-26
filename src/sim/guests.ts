import { wrongWayOf } from "./astray"
import {
  isInBed,
  isOffFeet,
  isRising,
  isSleepwalking,
  isUpset,
  wayToBed,
  wayToDesk,
  type WayDown,
} from "./beds"
import { MINUTES_PER_DAY, dayOf, timeAfter } from "./clock"
import type { Config } from "./config"
import { wrongIn } from "./faults"
import { hasLuggageInHand } from "./luggage"
import { leavingDayOf } from "./leavingDay"
import { asksAt, showerSpotOf } from "./hotWater"
import { isInScene } from "./mice"
import { spotFor } from "./loot"
import { trackMud } from "./mud"
import { restingAt } from "./meters"
import { paceOf } from "./hangovers"
import { besidePhone } from "./phone"
import { seatWith } from "./seats"
import { shared, replaced, withChanges } from "./shared"
import type { GameState, Guest, Rising } from "./state"
import { isBellTaken } from "./ending"
import { isAboutShower } from "./stays"
import { spotInStreet } from "./smokedOut"
import { isStoppedShort } from "./surprise"
import { isHeldUpBy } from "./surpriseParty"
import type { Place, World } from "./world"
import { nextToilet } from "./plumbing"
import { walkToGoal } from "./strolling"
import { stepWait, losePatience, withKeysLeft } from "./patience"
import { isTalkedTo } from "./standing"
import { isDown } from "./slipping"

/** What guests see and change as they go about their plans. */
export type Around = Pick<
  GameState,
  | "step"
  | "playFrom"
  | "visit"
  | "stormHit"
  | "players"
  | "fixtures"
  | "litter"
  | "bags"
  | "towels"
  | "cups"
  | "trays"
  | "keepsakes"
  | "linen"
  | "luggage"
  | "numbers"
  | "doors"
  | "keys"
  | "guests"
  | "maid"
  | "handyman"
  | "cleaners"
  | "chef"
  | "inspector"
  | "mud"
  | "wind"
  | "numbers"
  | "wrongNumbers"
  | "goose"
  | "dog"
  | "power"
  | "closedRooms"
  | "innOwns"
  | "kitchen"
  | "lockedIn"
  | "party"
  | "fire"
  | "smoke"
>

/**
 * Whether they walk in this step. Someone talking to them keeps them still, and
 * so does one who upsets them. Whom the goose has just bitten hops first, and
 * who has slipped sits there.
 */
const isWalking = (guest: Guest, around: Around, config: Config) => {
  const { players, step } = around
  const { id, plan, bitten } = guest
  if (bitten && bitten.steps < config.goose.hopSteps) return false
  if (isDown(guest, step, config)) return false
  const isOnTheirWay =
    plan === "comeIn" ||
    plan === "walk" ||
    plan === "return" ||
    plan === "bringKey" ||
    plan === "goAsk" ||
    plan === "leave" ||
    plan === "plumb" ||
    plan === "goOut" ||
    plan === "comeBack" ||
    plan === "getCoffee" ||
    plan === "goSit" ||
    plan === "toProtest" ||
    plan === "goSteal" ||
    plan === "goUp" ||
    plan === "toPhone" ||
    plan === "toAsk" ||
    plan === "toShower" ||
    plan === "toGripe" ||
    plan === "getOut" ||
    plan === "goIn" ||
    plan === "potter" ||
    (plan === "stay" && !isOffFeet(guest) && !isUpset(guest.doing))
  return (
    isOnTheirWay && !isTalkedTo(players, id) && !isHeldUpBy(around, id, config)
  )
}

/**
 * The first spot where nobody stands, in a row from the bell to its right. The one at the
 * bell isn't theirs while it is for who has reserved a room.
 */
const spotAtDesk = ({ desk }: World, around: Around, config: Config): Place => {
  const { guestSize } = config
  const first = isBellTaken(around, config) ? 1 : 0
  const spots = around.guests.map((_, index) => ({
    ...desk,
    x: desk.x + (first + index) * guestSize,
  }))
  const isFree = (spot: Place) =>
    !around.guests.some(
      (guest) =>
        !isWalking(guest, around, config) &&
        // Who has run from there comes back.
        (guest.bitten?.back ?? guest.place).x === spot.x &&
        (guest.bitten?.back ?? guest.place).y === spot.y,
    )
  return spots.find(isFree) ?? spots[0] ?? desk
}

/**
 * The guest after a step of inspecting their room. Their nights in it count from
 * the day they settle in, may be others for somebody to leave each day, and are over once the storm gets into it, but for the first.
 * It gets into a room only once: one that is repaired is theirs for as long as they like.
 */
const inspect = (
  { guestRooms }: World,
  { stormHit, guests }: Pick<GameState, "stormHit" | "guests">,
  guest: Guest & Readonly<{ room: string }>,
  wrong: Guest["wrong"],
  today: number,
  config: Config,
): Guest => {
  if (wrong === null) {
    const { alarm, checksOut: planned } = guest
    const cameOn = Math.max(guest.cameOn, today)
    const closesOn = Object.hasOwn(stormHit, guest.room)
      ? Infinity
      : (guestRooms[guest.room].closesOn ?? Infinity)
    const drawn = planned + cameOn - guest.cameOn
    const checksOut = Math.min(
      leavingDayOf(guests, guest, drawn, cameOn, config),
      Math.max(closesOn, cameOn + 1),
    )
    const later = (checksOut - planned) * MINUTES_PER_DAY
    return {
      ...{ ...guest, plan: "stay", looked: 0, cameOn, checksOut },
      ...(alarm !== undefined && { alarm: alarm + later }),
    }
  }
  const looked = guest.looked + 1
  return looked < config.inspectSteps
    ? { ...guest, looked }
    : { ...guest, plan: "return", wrong, looked: 0 }
}

/** Whether a guest comes in with luggage, which they put down before anything else. */
const isToPutDown = (world: World, around: Around, { id, plan }: Guest) =>
  plan === "comeIn" &&
  world.luggage !== undefined &&
  hasLuggageInHand(around, id)
/** Somebody who finds that it isn't their room, for as long as they'd look at theirs. */
const stare = (guest: Guest, config: Config): Guest =>
  guest.looked + 1 < config.inspectSteps
    ? { ...guest, looked: guest.looked + 1 }
    : { ...guest, plan: "return", looked: 0 }

/**
 * Somebody who is back at the desk from the room of somebody else, and wants one as at
 * first. They have handed in the key that they had: see `stepGuests`.
 */
const withoutRoom = ({
  sentTo: _,
  through: __,
  says: ___,
  ...guest
}: Guest): Guest => {
  void [_, __, ___]
  return { ...guest, plan: "wait", room: null, wrong: null, unanswered: 0 }
}

/** Where a guest walks to, or null if there is no such place. */
const goalOf = (
  world: World,
  state: Around,
  guest: Guest,
  config: Config,
): Place | null => {
  const { plan, room, seat, place, plumber, sentTo, thief, pottersTo } = guest
  if (isToPutDown(world, state, guest)) return world.luggage!.beside
  if (plan === "getOut")
    return spotInStreet(world, state.guests.indexOf(guest), config)
  if (plan === "potter" && pottersTo) return pottersTo
  if (plan === "getCoffee") return world.coffee?.beside ?? null
  if (plan === "goSit") return seatWith(world, seat)?.beside ?? null
  if (plan === "toPhone") return besidePhone(world, config)
  // Where he is until he knows where to go
  if (plan === "plumb") return nextToilet(world, plumber, config) ?? place
  if (room !== null && (plan === "toAsk" || plan === "toGripe"))
    return asksAt(world, room, config)
  if (room !== null && plan === "toShower")
    return showerSpotOf(world, room, config)
  if (plan === "goSteal" && thief?.goes)
    return spotFor(world, thief.goes, config) ?? null
  if (plan === "leave" || plan === "goOut") return world.wayOut ?? null
  if (plan === "comeIn" || plan === "return")
    return spotAtDesk(world, state, config)
  if (plan === "bringKey" || plan === "goAsk" || plan === "toProtest")
    return spotAtDesk(world, state, config)
  return room === null
    ? null
    : world.guestRooms[sentTo ?? room].guestDestination
}

/** How a guest who stays in their room gets into bed there, or onto the chair. */
const wayDownOf = (
  world: World,
  { doors, guests }: Around,
  { id, room, place, doing }: Guest,
  config: Config,
): WayDown | null => {
  if (room === null) return null
  if (doing === "toDesk") return wayToDesk(world, room)
  const taken = guests
    .filter((each) => each.id !== id && isInBed(each))
    .map((each) => each.place)
  return wayToBed(world, doors, room, place, config, taken)
}

/**
 * Someone after another step of getting up. They have dressed by the time they
 * stand, and are dry.
 */
const rise = (
  world: World,
  { doors }: Around,
  guest: Guest,
  doing: Rising,
  config: Config,
): Guest => {
  const rises = doing.rises + 1
  if (rises < config.riseSteps) return { ...guest, doing: { ...doing, rises } }
  if (doing.from === "seat") {
    const { seat, ...up } = guest
    const place = seatWith(world, seat)?.beside ?? guest.place
    // Who waited there for a room has the key of one now, or asks at the desk again.
    if (guest.plan === "sit") {
      const { doing: _, ...waited } = up
      void _
      // Or fetches a coffee, and comes back to their seat.
      if (guest.early) return { ...waited, seat, place, plan: "getCoffee" }
      return { ...waited, place, plan: guest.room === null ? "comeIn" : "walk" }
    }
    return { ...up, doing: doing.then, place }
  }
  const room = guest.room!
  const way =
    doing.from === "bed"
      ? wayToBed(world, doors, room, guest.place, config)
      : wayToDesk(world, room)
  const place = way?.beside ?? guest.place
  return { ...guest, doing: doing.then, place, wet: false }
}

/** What a guest does once they are where they were going. They leave for good. */
const ARRIVED = {
  comeIn: "wait",
  walk: "inspect",
  return: "complain",
  bringKey: "checkOut",
  goAsk: "ask",
  goOut: "out",
  comeBack: "stay",
  getCoffee: "atMachine",
  goSit: "sit",
  toProtest: "protest",
  goUp: "stay",
  toPhone: "onPhone",
  toAsk: "asks",
  toShower: "showers",
  toGripe: "gripes",
  getOut: "outside",
  goIn: "stay",
} as const

/** The state after one guest has gone a step on with their plan. */
const stepGuest = (
  world: World,
  state: Around,
  guest: Guest,
  usual: Config,
): Around => {
  const { plan, room } = guest
  const guestSpeed = paceOf(guest, usual)
  const config =
    guestSpeed === usual.guestSpeed ? usual : { ...usual, guestSpeed }
  const changeTo = (changed: Guest): Around => ({
    ...state,
    guests: replaced(state.guests, guest, changed),
  })
  const gone = () => state.guests.filter((each) => each !== guest)
  const now = timeAfter(state, config)
  if (plan === "inspect" && guest.sentTo) return changeTo(stare(guest, config))
  if (plan === "inspect" && room !== null) {
    const wrong = wrongIn(world, state, room)
    const today = dayOf(now, config)
    return changeTo(
      inspect(world, state, { ...guest, room }, wrong, today, config),
    )
  }
  if (isRising(guest.doing))
    return changeTo(rise(world, state, guest, guest.doing, config))
  if (!isWalking(guest, state, config)) return state
  if (isStoppedShort(world, state, guest, config)) return state
  // They have run already, or walked in their sleep: see panic.ts and sleepwalking.ts.
  if (isInScene(guest.doing) || isSleepwalking(guest.doing)) return state

  // Who has settled in goes to bed first, if there is one.
  const way = plan === "stay" ? wayDownOf(world, state, guest, config) : null
  if (plan === "stay" && way === null) return state
  const wrongWay = wrongWayOf(world, state, guest, config)
  const goal = way?.beside ?? wrongWay ?? goalOf(world, state, guest, config)
  if (goal === null) return { ...state, guests: gone() }
  const walked = walkToGoal(world, state, guest, goal, config)
  const { place, doors } = walked
  // Who has the dog with them shuts no door on him: see dog.ts.
  const through =
    walked.through?.shut && state.dog?.owner === guest.id
      ? { ...walked.through, shut: false }
      : walked.through
  /** In the wrong room they aren't there yet. */
  const isThere = place === goal && !wrongWay
  if (plan === "leave" && isThere) return { ...state, guests: gone() }
  const isThereYet = !isToPutDown(world, state, guest)
  const arrived =
    isThereYet && Object.hasOwn(ARRIVED, plan)
      ? ARRIVED[plan as keyof typeof ARRIVED]
      : plan
  const isAtSpot =
    plan === "goSit" && seatWith(world, guest.seat)?.kind === "spot"
  const { through: _, ...rest } = guest
  void _
  if (plan === "return" && guest.sentTo && place === goal)
    return { ...changeTo({ ...withoutRoom(guest), place }), doors }
  const moved: Guest = {
    ...rest,
    ...(through && { through }),
    place,
    plan: isThere ? (isAtSpot ? "stand" : arrived) : plan,
    // To go on with their day from there
    ...((plan === "comeBack" || plan === "goIn") &&
      isThere && { doing: "toBed" as const }),
    ...(plan === "goSit" &&
      !isAtSpot &&
      place === goal && {
        place: seatWith(world, guest.seat)!.down,
        doing: "sitting" as const,
      }),
    ...(guest.shower &&
      isAboutShower(guest) &&
      place === goal && { shower: { ...guest.shower, since: state.step + 1 } }),
    ...(way &&
      place === goal && {
        place: way.down,
        doing:
          guest.doing === "toDesk" ? "working" : restingAt(guest, now, config),
      }),
  }
  const { mud } = state
  const tracked = trackMud(
    ...([world, guest, walked, { guest: moved, mud }] as const),
    ...([state.step, config] as const),
  )
  return {
    ...state,
    guests: replaced(state.guests, guest, tracked.guest),
    ...{ mud: tracked.mud, doors },
  }
}

/**
 * The guests, the mud, the doors and the keys after a step, given what is around
 * them by its end. Someone talking to a guest keeps them from walking. They go one
 * at a time, so two can't take the same spot at the desk.
 */
export const stepGuests = (
  world: World,
  around: Around,
  config: Config,
): Pick<GameState, "guests" | "mud" | "doors" | "keys"> => {
  const waiting = shared(
    around.guests,
    around.guests.map((guest) =>
      losePatience(stepWait(guest, around, config), around, config),
    ),
  )
  const { guests, mud, doors } = waiting.reduce<Around>(
    (state, guest) => stepGuest(world, state, guest, config),
    withChanges(around, { guests: waiting }),
  )
  // Who is gone has left theirs before.
  const after = waiting.map(
    (guest) => guests.find(({ id }) => id === guest.id) ?? guest,
  )
  const keys = withKeysLeft(around.keys, around.guests, after)
  return { guests, mud, doors, keys }
}
