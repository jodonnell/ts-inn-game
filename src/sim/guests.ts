import {
  isAsleep,
  isInBed,
  isOffFeet,
  isRising,
  isUpset,
  wayToBed,
  wayToDesk,
  type WayDown,
} from "./beds"
import { minutesAt, playStepAt } from "./clock"
import type { Config } from "./config"
import { doorTapOf, passageTowards } from "./doors"
import { wrongIn } from "./faults"
import { isAtEase, type Around as Met } from "./intruding"
import { isUpForLeak, spotForLeak } from "./leaks"
import { dayOf, restingAt } from "./nights"
import { isOut } from "./outings"
import { patienceOf } from "./personalities"
import { shared } from "./shared"
import type { GameState, Guest, Mud, Rising } from "./state"
import { isAtFrontDesk, isTalkedTo } from "./talking"
import { insideFrontDoor, roundThings, turnAtDesk } from "./ways"
import { middleOf, placeOf, roomAt, type Place, type World } from "./world"

/** What guests see and change as they go about their plans. */
type Around = Pick<
  GameState,
  | "step"
  | "playFrom"
  | "players"
  | "fixtures"
  | "litter"
  | "bags"
  | "doors"
  | "guests"
  | "mud"
>

/** A step of walking in one room: where it ended, and how far that was. */
type Walked = Readonly<{ end: Place; distance: number }>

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
const walkToGoal = (
  world: World,
  around: Around,
  { place: from, through }: Guest,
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

const isGuestRoom = ({ guestRooms }: World, room: string) =>
  Object.hasOwn(guestRooms, room)

/** Out in the rain, mud on the ground is nothing to clean. */
const isOutside = (world: World, room: string) =>
  world.wayOut !== undefined && roomAt(world, world.wayOut) === room

/**
 * Whether they walk in this step. Someone talking to them keeps them still, and
 * so does one who upsets them.
 */
const isWalking = (guest: Guest, { players }: Around) => {
  const { id, plan } = guest
  const isOnTheirWay =
    plan === "walk" ||
    plan === "return" ||
    plan === "bringKey" ||
    plan === "leave" ||
    plan === "goOut" ||
    plan === "comeBack" ||
    (plan === "stay" && !isOffFeet(guest) && !isUpset(guest.doing))
  return isOnTheirWay && !isTalkedTo(players, id)
}

/** The first spot where nobody stands, in a row from the bell to its right. */
const spotAtDesk = (
  { desk }: World,
  around: Around,
  { guestSize }: Config,
): Place => {
  const spots = around.guests.map((_, index) => ({
    ...desk,
    x: desk.x + index * guestSize,
  }))
  const isFree = (spot: Place) =>
    !around.guests.some(
      (guest) =>
        !isWalking(guest, around) &&
        guest.place.x === spot.x &&
        guest.place.y === spot.y,
    )
  return spots.find(isFree) ?? desk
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
    return {
      ...{ ...guest, plan: "stay", looked: 0 },
      ...{ cameOn: guest.cameOn + late, checksOut: guest.checksOut + late },
    }
  }
  const looked = guest.looked + 1
  return looked < config.inspectSteps
    ? { ...guest, looked }
    : { ...guest, plan: "return", wrong, looked: 0 }
}

/** What it goes by which mud a wet guest leaves. */
type Tracking = Pick<Guest, "id" | "place" | "sinceMud">

/**
 * The patch a wet guest leaves in a step, if they have walked far enough since
 * their last. It lies around where their feet were at that distance.
 */
const mudFrom = (
  { id, place, sinceMud }: Tracking,
  { end, distance }: Walked,
  step: number,
  { mudEvery, mudPatch }: Config,
): Mud | null => {
  if (sinceMud + distance < mudEvery) return null
  const part = (mudEvery - sinceMud) / distance
  return {
    // A guest leaves at most one in a step.
    id: `mud-${step}-${id}`,
    ...{ width: mudPatch.width, height: mudPatch.height },
    x: place.x + Math.round((end.x - place.x) * part) + mudPatch.x,
    y: place.y + Math.round((end.y - place.y) * part) + mudPatch.y,
    work: 0,
  }
}

/**
 * What a step of walking makes of a wet guest: how far they have walked since
 * they last left mud, and the mud with any patch they leave.
 */
export const trackMud = (
  guest: Tracking,
  walked: Walked,
  mud: GameState["mud"],
  step: number,
  config: Config,
): Pick<Guest, "sinceMud"> & Pick<GameState, "mud"> => {
  const patch = mudFrom(guest, walked, step, config)
  const sinceMud = guest.sinceMud + walked.distance
  return patch
    ? { sinceMud: sinceMud - config.mudEvery, mud: [...mud, patch] }
    : { sinceMud, mud }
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

/**
 * The guest, who may have wanted a room for another step with no answer, while
 * nobody talked to them. Once they have had enough, they leave. Who has been
 * told that somebody will be right with them has had an answer.
 */
const losePatience = (
  guest: Guest,
  { players, step }: Around,
  config: Config,
): Guest => {
  const { id, plan, answer } = guest
  if (plan !== "wait" || answer === "given" || answer === "told") return guest
  if (isTalkedTo(players, id)) return guest
  const patience = patienceOf(guest, config)
  const unanswered = Math.min(guest.unanswered + 1, patience)
  if (unanswered < patience) return { ...guest, unanswered }
  const { answer: _, ...leaving } = guest
  void _
  const says = { line: "givesUp", since: step + 1 } as const
  return { ...leaving, unanswered, plan: "leave", says }
}

/** Where a guest walks to, or null if there is no such place. */
const goalOf = (
  world: World,
  state: Around,
  { plan, room }: Guest,
  config: Config,
): Place | null => {
  if (plan === "leave" || plan === "goOut") return world.wayOut ?? null
  if (plan === "return" || plan === "bringKey")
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
  const room = guest.room!
  const way =
    doing.from === "bed"
      ? wayToBed(world, doors, room, guest.place, config)
      : wayToDesk(world, room)
  const place = way?.beside ?? guest.place
  return { ...guest, doing: doing.then, place, wet: false }
}

/**
 * Someone who is up for a leak in their room, a step further to where they stand
 * for it: straight, also between the doorway of their open door and the room.
 */
const walkForLeak = (
  world: World,
  guest: Guest,
  spot: Place,
  config: Config,
): Guest => {
  const { place } = guest
  if (place.x === spot.x && place.y === spot.y) return guest
  const next = roundThings(world, guest.room!, place, spot, config)
  return { ...guest, place: walkTowards(place, next, config).end }
}

/** A guest who has left a patch of mud: their shoes are clean after their last. */
const withLessMud = (guest: Guest): Guest => {
  const { mudLeft, ...rest } = guest
  if (mudLeft === undefined) return guest
  return mudLeft > 1
    ? { ...rest, mudLeft: mudLeft - 1 }
    : { ...rest, wet: false }
}

/** What a guest does once they are where they were going. They leave for good. */
const ARRIVED = {
  walk: "inspect",
  return: "complain",
  bringKey: "checkOut",
  goOut: "out",
  comeBack: "stay",
} as const

/** The state after one guest has gone a step on with their plan. */
const stepGuest = (
  world: World,
  state: Around,
  guest: Guest,
  config: Config,
): Around => {
  const { plan, room } = guest
  const changeTo = (changed: Guest): Around => ({
    ...state,
    guests: state.guests.map((each) => (each === guest ? changed : each)),
  })
  const gone = () => state.guests.filter((each) => each !== guest)
  const now = minutesAt(playStepAt(state) + 1, config)
  if (plan === "inspect" && room !== null) {
    const wrong = wrongIn(world, state, room)
    return changeTo(inspect(guest, wrong, dayOf(now), config))
  }
  if (isRising(guest.doing))
    return changeTo(rise(world, state, guest, guest.doing, config))
  if (!isWalking(guest, state)) return state
  const spot = spotForLeak(world, guest)
  if (spot) return changeTo(walkForLeak(world, guest, spot, config))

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
    ...(way &&
      place === goal && {
        place: way.down,
        doing: guest.doing === "toDesk" ? "working" : restingAt(guest, now),
      }),
  }
  const opened = { ...changeTo(moved), doors }
  const from = roomAt(world, guest.place)
  if (!guest.wet || isGuestRoom(world, from) || isOutside(world, from)) {
    return opened
  }
  const { sinceMud, mud } = trackMud(
    guest,
    walked,
    state.mud,
    state.step,
    config,
  )
  const tracked = { ...moved, sinceMud }
  const after = mud === state.mud ? tracked : withLessMud(tracked)
  return { ...opened, guests: changeTo(after).guests, mud }
}

/**
 * The guest, who may have seen a bag of rubbish lying in the room they are in.
 * It counts once, so nothing more is kept of it.
 */
const seeBags = (
  world: World,
  around: Around,
  guest: Guest,
  config: Config,
): Guest => {
  if (guest.sawBag || isAsleep(guest) || isOut(guest)) return guest
  const lying = Object.values(around.bags).filter((at) => at.kind === "floor")
  if (lying.length === 0) return guest
  const room = roomAt(world, guest.place)
  const isSeen = lying.some(
    (at) => roomAt(world, middleOf({ ...at, ...config.bagSize })) === room,
  )
  return isSeen ? { ...guest, sawBag: true } : guest
}

/**
 * The guests and the mud after a step, given what is around them by its end.
 * Someone talking to a guest keeps them from walking, but not from looking
 * around. They go one at a time, so two can't take the same spot at the desk.
 */
export const stepGuests = (
  world: World,
  around: Around,
  config: Config,
): Pick<GameState, "guests" | "mud" | "doors"> => {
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
  const seeing = shared(
    guests,
    guests.map((guest) => seeBags(world, around, guest, config)),
  )
  return { guests: seeing, mud, doors }
}

/**
 * The guests after players have moved, each disturbed if someone came into
 * their room once they had settled in. Who was already there, such as from
 * making the bed while they looked, doesn't disturb them, nor does anyone while
 * they are up for a leak or at ease with visitors, or who brings a towel that
 * they want.
 */
export const disturbGuests = (
  world: World,
  before: GameState["players"],
  after: Met,
  config: Config,
): GameState["guests"] => {
  const { players, guests } = after
  const comers = (room: string, wantsTowel: boolean) =>
    players.some(
      ({ id, place, towel }) =>
        roomAt(world, place) === room &&
        !(towel && wantsTowel) &&
        !before.some(
          (was) => was.id === id && roomAt(world, was.place) === room,
        ),
    )
  return shared(
    guests,
    guests.map((guest) => {
      const { plan, room, disturbed, doing, wants } = guest
      if (plan !== "stay" || disturbed || room === null) return guest
      if (isUpForLeak(doing)) return guest
      return comers(room, wants !== undefined) &&
        !isAtEase(after, guest, config)
        ? { ...guest, disturbed: true }
        : guest
    }),
  )
}
