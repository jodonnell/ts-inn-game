import {
  isInBed,
  isOffFeet,
  isRising,
  isUpset,
  wayToBed,
  wayToDesk,
  type WayDown,
} from "./beds"
import { dayOf, MINUTES_PER_DAY, minutesAt, playStepAt, stepsIn } from "./clock"
import type { Config } from "./config"
import { doorTapOf, passageTowards } from "./doors"
import { FIRST_GUEST, isFirstWaiting } from "./firstGuest"
import { wrongIn } from "./faults"
import {
  isAtEase,
  isExpecting,
  isComingIn,
  type Around as Met,
} from "./intruding"
import { isInScene, isUpForMouse } from "./mice"
import { trackMud, type Walked } from "./mud"
import { restingAt } from "./meters"
import { patienceOf } from "./personalities"
import { paceOf } from "./hangovers"
import { seatWith } from "./seats"
import { shared } from "./shared"
import type { GameState, Guest, Rising } from "./state"
import { isAtFrontDesk, isTalkedTo } from "./talking"
import { isBellTaken } from "./ending"
import { isStoppedShort } from "./surprise"
import { insideFrontDoor, roundThings, turnAtDesk } from "./ways"
import { placeOf, roomAt, type Place, type World } from "./world"

/** What guests see and change as they go about their plans. */
type Around = Pick<
  GameState,
  | "step"
  | "playFrom"
  | "visit"
  | "players"
  | "fixtures"
  | "litter"
  | "bags"
  | "towels"
  | "cups"
  | "linen"
  | "doors"
  | "keys"
  | "guests"
  | "maid"
  | "mud"
  | "wind"
  | "goose"
  | "power"
>

/** Walks a step straight to another place in the same room. */
export const walkTowards = (
  from: Place,
  to: Place,
  { guestSpeed }: Config,
): Walked => {
  const [dx, dy] = [to.x - from.x, to.y - from.y]
  // Unlike Math.hypot, Math.sqrt gives the same result in every browser.
  const left = Math.sqrt(dx * dx + dy * dy)
  if (left <= guestSpeed) return { end: to, distance: Math.round(left) }
  const end = {
    ...from,
    x: from.x + Math.round((dx / left) * guestSpeed),
    y: from.y + Math.round((dy / left) * guestSpeed),
  }
  return { end, distance: guestSpeed }
}

/** Where a guest is after a step towards a goal, and what they did to doors. */
type Stepped = Walked &
  Readonly<{
    place: Place
    through: Guest["through"]
    doors: GameState["doors"]
  }>

/** Where to walk to first: from the row at the desk to the front door, along it. */
const viaTurn = (world: World, from: Place, to: Place): Place => {
  const inside = insideFrontDoor(world)
  const turn = turnAtDesk(world)
  const isWayOut = to.x === inside?.x && to.y === inside.y
  const isInRow = from.y === turn?.y && from.x !== turn.x
  return isWayOut && isInRow ? turn : to
}

/**
 * A step towards a goal from a room, straight to it or to the door that is the
 * first on the way there, and round what stands in between. Who gets to that
 * door is to go through it next, or is across at once if it has no doorway, as
 * in a made-up inn of rooms apart.
 */
const walkInRoom = (
  world: World,
  from: Place,
  goal: Place,
  config: Config,
): Walked & Readonly<{ place: Place; through: Guest["through"] }> => {
  const [here, there] = [roomAt(world, from), roomAt(world, goal)]
  const walkTo = (to: Place) => {
    const next = roundThings(
      world,
      here,
      from,
      viaTurn(world, from, to),
      config,
    )
    const walked = walkTowards(from, next, config)
    return { ...walked, place: walked.end, through: undefined }
  }
  if (here === there) return walkTo(goal)
  const passage = passageTowards(world, here, there)
  if (!passage) return walkTo(from)
  const { at, beyond } = passage
  const walked = walkTo(at)
  if (walked.end !== at) return walked
  const to = roomAt(world, beyond)
  const door = world.rooms[here].doors.find((each) => each.to.room === to)
  if (!door?.doorway) return { ...walked, place: beyond }
  return { ...walked, through: { from: here, to, shut: false } }
}

/**
 * Walks a step of the way to anywhere in the inn. In the way are doors,
 * and what stands in the rooms. Going to another room leads through every room between, in
 * front of one door after another and then through it to in front of it on the
 * other side. A closed door takes them a step to open, and if they opened it, a step
 * to shut behind them, once nobody stands in it. Where no way leads, they stay
 * where they are.
 */
export const walkToGoal = (
  world: World,
  around: Pick<Around, "doors" | "players" | "guests" | "maid">,
  { place: from, through }: Pick<Guest, "place" | "through">,
  goal: Place,
  config: Config,
): Stepped => {
  const { doors } = around
  const still = { end: from, distance: 0, place: from, through, doors }
  if (!through) return { ...still, ...walkInRoom(world, from, goal, config) }
  const door = world.rooms[through.from].doors.find(
    ({ to }) => to.room === through.to,
  )!
  const beyond = placeOf(world.rooms, door.to)
  if (!doors[door.id]) {
    const opened = { ...doors, [door.id]: true }
    return { ...still, through: { ...through, shut: true }, doors: opened }
  }
  if (from.x !== beyond.x || from.y !== beyond.y) {
    const walked = walkTowards(from, beyond, config)
    return { ...still, ...walked, place: walked.end }
  }
  if (!through.shut)
    return { ...still, ...walkInRoom(world, from, goal, config) }
  // It is closed only once nobody stands in it.
  if (!doorTapOf(door, around, config)) return still
  const shut = { ...doors, [door.id]: false }
  return { ...still, through: undefined, doors: shut }
}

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
    plan === "goUp" ||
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
 * the day they settle in.
 */
const inspect = (
  guest: Guest,
  wrong: Guest["wrong"],
  today: number,
  config: Config,
): Guest => {
  if (wrong === null) {
    const late = Math.max(0, today - guest.cameOn)
    const { alarm } = guest
    return {
      ...{ ...guest, plan: "stay", looked: 0 },
      ...{ cameOn: guest.cameOn + late, checksOut: guest.checksOut + late },
      ...(alarm !== undefined && { alarm: alarm + late * MINUTES_PER_DAY }),
    }
  }
  const looked = guest.looked + 1
  return looked < config.inspectSteps
    ? { ...guest, looked }
    : { ...guest, plan: "return", wrong, looked: 0 }
}

/**
 * The guest, who may have waited at the desk for another step: for a room, to
 * have a complaint settled, or to check out. That counts from when somebody has first talked to
 * them, so the opening scene doesn't, and never while somebody does.
 */
const stepWait = (
  guest: Guest,
  { players }: Around,
  { longWaitSteps }: Config,
): Guest => {
  const { id, waited } = guest
  if (isTalkedTo(players, id))
    return waited === null ? { ...guest, waited: 0 } : guest
  return isAtFrontDesk(guest) && waited !== null && waited < longWaitSteps
    ? { ...guest, waited: waited + 1 }
    : guest
}

/** A guest who has had enough, and leaves without a room. */
const giveUp = (
  { answer: _, kept: __, ...guest }: Guest,
  step: number,
): Guest => {
  void [_, __]
  const says = { line: "givesUp", since: step + 1 } as const
  return { ...guest, plan: "leave", room: null, wrong: null, says }
}

/**
 * The guest, who may have stood at the desk for another step while nobody talked
 * to them. Once they have had enough, they leave: soon if they want a room and
 * have no answer, and much later if they were promised one, were told that
 * somebody will be right with them, or complain. The first guest has
 * nowhere else to go, and stays however long it takes.
 */
const losePatience = (
  guest: Guest,
  { players, step }: Around,
  config: Config,
): Guest => {
  const { id, plan, answer } = guest
  if (plan !== "wait" && plan !== "complain") return guest
  if (guest.bitten) return guest
  if (isTalkedTo(players, id)) return guest
  if (plan === "complain" || answer === "given" || answer === "told") {
    // As for `waited`, not before somebody has talked to them.
    if (guest.waited === null || id === FIRST_GUEST) return guest
    const kept = (guest.kept ?? 0) + 1
    return kept < stepsIn(config.keptWaitingMinutes, config)
      ? { ...guest, kept }
      : giveUp(guest, step)
  }
  const patience = patienceOf(guest, config)
  const unanswered = Math.min(guest.unanswered + 1, patience)
  const waiting =
    unanswered === guest.unanswered ? guest : { ...guest, unanswered }
  return unanswered < patience || isFirstWaiting(guest)
    ? waiting
    : giveUp(waiting, step)
}

/** Where a guest walks to, or null if there is no such place. */
const goalOf = (
  world: World,
  state: Around,
  { plan, room, seat }: Guest,
  config: Config,
): Place | null => {
  if (plan === "getCoffee") return world.coffee?.beside ?? null
  if (plan === "goSit") return seatWith(world, seat)?.beside ?? null
  if (plan === "leave" || plan === "goOut") return world.wayOut ?? null
  if (plan === "comeIn" || plan === "return" || plan === "bringKey")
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
  goUp: "stay",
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
    guests: state.guests.map((each) => (each === guest ? changed : each)),
  })
  const gone = () => state.guests.filter((each) => each !== guest)
  const now = minutesAt(playStepAt(state) + 1, config)
  if (plan === "inspect" && room !== null) {
    const wrong = wrongIn(world, state, room)
    return changeTo(inspect(guest, wrong, dayOf(now, config), config))
  }
  if (isRising(guest.doing))
    return changeTo(rise(world, state, guest, guest.doing, config))
  if (!isWalking(guest, state, config)) return state
  if (isStoppedShort(world, state, guest, config)) return state
  // They have run already: see panic.ts.
  if (isInScene(guest.doing)) return state

  // Who has settled in goes to bed first, if there is one.
  const way = plan === "stay" ? wayDownOf(world, state, guest, config) : null
  if (plan === "stay" && way === null) return state
  const goal = way?.beside ?? goalOf(world, state, guest, config)
  if (goal === null) return { ...state, guests: gone() }
  const walked = walkToGoal(world, state, guest, goal, config)
  const { place, through, doors } = walked
  if (plan === "leave" && place === goal) return { ...state, guests: gone() }
  const arrived = Object.hasOwn(ARRIVED, plan)
    ? ARRIVED[plan as keyof typeof ARRIVED]
    : plan
  const { through: _, ...rest } = guest
  void _
  const moved: Guest = {
    ...rest,
    ...(through && { through }),
    place,
    plan: place === goal ? arrived : plan,
    // To go on with their day from there
    ...(plan === "comeBack" && place === goal && { doing: "toBed" as const }),
    ...(plan === "goSit" &&
      place === goal && {
        place: seatWith(world, guest.seat)!.down,
        doing: "sitting" as const,
      }),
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

/** The keys, with those on the rack again whose guests have just given up. */
const withKeysLeft = (
  keys: GameState["keys"],
  before: readonly Guest[],
  after: readonly Guest[],
): GameState["keys"] =>
  before.reduce(
    (left, { room }, i) =>
      room !== null && after[i].room === null
        ? { ...left, [room]: "rack" }
        : left,
    keys,
  )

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

/**
 * The guests after players have moved, each disturbed if someone came into
 * their room once they had settled in. Who was already there, such as from
 * making the bed while they looked, or in its bathroom, doesn't disturb them,
 * nor does anyone while they are up for a mouse, at ease with visitors, or expect
 * somebody, as they have called for something.
 */
export const disturbGuests = (
  world: World,
  before: GameState["players"],
  after: Met,
  config: Config,
): GameState["guests"] => {
  const { players, guests } = after
  return shared(
    guests,
    guests.map((guest) => {
      const { plan, room, disturbed, doing, hungover, wantedQuiet } = guest
      const knowsAll = disturbed && (!hungover || wantedQuiet)
      if (plan !== "stay" || knowsAll || room === null) return guest
      if (isUpForMouse(doing)) return guest
      const isWalkedInOn = players.some((player) =>
        isComingIn(world, before, player, room),
      )
      return isWalkedInOn &&
        !isExpecting(after, guest) &&
        !isAtEase(world, after, guest, config)
        ? {
            ...{ ...guest, disturbed: true },
            ...(hungover && { wantedQuiet: true }),
          }
        : guest
    }),
  )
}
