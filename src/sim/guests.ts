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
import { asksAt, showerSpotOf } from "./hotWater"
import { isInScene } from "./mice"
import { spotFor } from "./loot"
import { trackMud } from "./mud"
import { restingAt } from "./meters"
import { paceOf } from "./hangovers"
import { seatWith } from "./seats"
import { shared, replaced } from "./shared"
import type { GameState, Guest, Rising } from "./state"
import { isBellTaken } from "./ending"
import { isAboutShower } from "./stays"
import { spotInStreet } from "./smokedOut"
import { isStoppedShort } from "./surprise"
import type { Place, World } from "./world"
import { walkToGoal } from "./strolling"
import { stepWait, losePatience, withKeysLeft } from "./patience"
import { isTalkedTo } from "./standing"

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
  | "keepsakes"
  | "trays"
  | "linen"
  | "luggage"
  | "doors"
  | "keys"
  | "guests"
  | "maid"
  | "handyman"
  | "mud"
  | "wind"
  | "goose"
  | "power"
  | "closedRooms"
  | "innOwns"
  | "kitchen"
>

/**
 * Whether they walk in this step. Someone talking to them keeps them still, and
 * so does one who upsets them. Whom the goose has just bitten hops first.
 */
const isWalking = (guest: Guest, { players }: Around, { goose }: Config) => {
  const { id, plan, bitten } = guest
  if (bitten && bitten.steps < goose.hopSteps) return false
  const isOnTheirWay =
    plan === "comeIn" ||
    plan === "walk" ||
    plan === "return" ||
    plan === "bringKey" ||
    plan === "leave" ||
    plan === "goOut" ||
    plan === "comeBack" ||
    plan === "getCoffee" ||
    plan === "goSit" ||
    plan === "toProtest" ||
    plan === "goSteal" ||
    plan === "goUp" ||
    plan === "toAsk" ||
    plan === "toShower" ||
    plan === "toGripe" ||
    plan === "getOut" ||
    plan === "goIn" ||
    plan === "potter" ||
    (plan === "stay" && !isOffFeet(guest) && !isUpset(guest.doing))
  return isOnTheirWay && !isTalkedTo(players, id)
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
 * the day they settle in, and are over once the storm gets into it, but for the first.
 * It gets into a room only once: one that is repaired is theirs for as long as they like.
 */
const inspect = (
  { guestRooms }: World,
  { stormHit }: Pick<GameState, "stormHit">,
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
    const checksOut = Math.min(
      planned + cameOn - guest.cameOn,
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

/** Where a guest walks to, or null if there is no such place. */
const goalOf = (
  world: World,
  state: Around,
  guest: Guest,
  config: Config,
): Place | null => {
  const { plan, room, seat, thief, pottersTo } = guest
  if (isToPutDown(world, state, guest)) return world.luggage!.beside
  if (plan === "getOut")
    return spotInStreet(world, state.guests.indexOf(guest), config)
  if (plan === "potter" && pottersTo) return pottersTo
  if (plan === "getCoffee") return world.coffee?.beside ?? null
  if (plan === "goSit") return seatWith(world, seat)?.beside ?? null
  if (room !== null && (plan === "toAsk" || plan === "toGripe"))
    return asksAt(world, room, config)
  if (room !== null && plan === "toShower")
    return showerSpotOf(world, room, config)
  if (plan === "goSteal" && thief?.goes)
    return spotFor(world, thief.goes, config) ?? null
  if (plan === "leave" || plan === "goOut") return world.wayOut ?? null
  if (
    plan === "comeIn" ||
    plan === "return" ||
    plan === "bringKey" ||
    plan === "toProtest"
  )
    return spotAtDesk(world, state, config)
  return room === null ? null : world.guestRooms[room].guestDestination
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
  goOut: "out",
  comeBack: "stay",
  getCoffee: "atMachine",
  goSit: "sit",
  toProtest: "protest",
  goUp: "stay",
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
  const goal = way?.beside ?? goalOf(world, state, guest, config)
  if (goal === null) return { ...state, guests: gone() }
  const walked = walkToGoal(world, state, guest, goal, config)
  const { place, through, doors } = walked
  if (plan === "leave" && place === goal) return { ...state, guests: gone() }
  const isThereYet = !isToPutDown(world, state, guest)
  const arrived =
    isThereYet && Object.hasOwn(ARRIVED, plan)
      ? ARRIVED[plan as keyof typeof ARRIVED]
      : plan
  const isAtSpot =
    plan === "goSit" && seatWith(world, guest.seat)?.kind === "spot"
  const { through: _, ...rest } = guest
  void _
  const moved: Guest = {
    ...rest,
    ...(through && { through }),
    place,
    plan: place === goal ? (isAtSpot ? "stand" : arrived) : plan,
    // To go on with their day from there
    ...((plan === "comeBack" || plan === "goIn") &&
      place === goal && { doing: "toBed" as const }),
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
  return { ...changeTo(tracked.guest), mud: tracked.mud, doors }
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
    { ...around, guests: waiting },
  )
  const keys = withKeysLeft(around.keys, around.guests, waiting)
  return { guests, mud, doors, keys }
}
