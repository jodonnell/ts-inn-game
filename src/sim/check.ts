import { SALLY } from "./housework"
import { moneyOf } from "./money"
import {
  beforeUpset,
  isAsleep,
  isAtDesk,
  isInSeat,
  isRising as getsUp,
  wayToDesk,
} from "./beds"
import { brokenIn } from "./boards"
import { longestCeremony } from "./ceremony"
import { dayOf, MINUTES_PER_DAY, minutesAt, playStepAt, stepsIn } from "./clock"
import { newGuestId } from "./arrivals"
import { CONFIG, type Config, type TimeRange } from "./config"
import {
  DIALOGUE,
  MASTER_BEDROOM,
  type GooseWordId,
  type HushId,
  type KindWordId,
  type OwnWordId,
  type LineId,
  type SaidId,
} from "./dialogue"
import type { Outburst } from "./intruding"
import { doorOf } from "./doors"
import { stepsToUnblock } from "./flood"
import { isInScene, isKeptByMouse, isUpForMouse, mostMouseSteps } from "./mice"
import { bagIdOf, bagSizeOf, bigBagIdOf } from "./litter"
import { isOut } from "./outings"
import { isOnAWalk } from "./passingBy"
import { patienceOf } from "./personalities"
import { canBeOnPhone, isOnPhone } from "./phone"
import type { Craving, Meter } from "./meters"
import { isHangoverTime } from "./hangovers"
import { isHereToParty } from "./purposes"
import { SONG } from "./singing"
import { seatWith } from "./seats"
import { isAtFrontDesk, OFFERS } from "./talking"
import type {
  Goose,
  GooseState,
  Person,
  Arrivals,
  Fire,
  Call,
  Doing,
  Errand,
  FixtureState,
  Laundry,
  Linen,
  Load,
  Towels,
  GameState,
  Guest,
  KeyHolder,
  Fleeing,
  Mouse,
  MouseState,
  Maid,
  Loose,
  Mud,
  Outing,
  Payment,
  Power,
  Phone,
  Player,
  Rising,
  Shift,
  Tipsy,
  Upset,
  Want,
  WebState,
  BoardState,
  Whereabouts,
  Wish,
  Wrong,
  Visit,
} from "./state"
import {
  isDownstairs,
  isFetchingCoffee,
  isOnOuting,
  isStayingOn,
  type Reason,
} from "./stays"
import { cupIdsOf, usedCupIdOf } from "./cups"
import { linenIdsOf, strippedIn } from "./linen"
import { towelIdsOf } from "./towels"
import { isWaiting } from "./visit"
import { frontDoorOf, VISITOR } from "./visitor"
import { isLate } from "./wishes"
import {
  findRoom,
  roomAt,
  middleOf,
  type Litter,
  type Place,
  type World,
} from "./world"

/*
 * Checks a state that came from outside: from another player, or a save. It
 * must be one that this world could have, so that nothing that reads it can
 * fail. It isn't checked whether a game could have led to it.
 *
 * Each type of the state has its fields listed here once. One that is missing
 * fails the type check, and a field that isn't listed is refused, so every test
 * of a whole story fails until it is.
 */

type Is<T> = (data: unknown) => data is T

type Size = Readonly<{ width: number; height: number }>

/** Every field of a type, also those that can be missing. */
type Fields<T> = { readonly [K in keyof T]-?: Is<T[K]> }

/** More players, guests, mud or payments than any game gets to. */
const MOST_IN_LIST = 5000
/** Years of play */
const MOST_STEPS = 2 ** 40
/** More days than any game gets to */
const MOST_DAYS = 1_000_000
const MOST_MONEY = 1_000_000
const LONGEST_ID = 64

const isRecord = (data: unknown): data is Record<string, unknown> =>
  typeof data === "object" && data !== null && !Array.isArray(data)

/** A record with these fields and no others. */
const recordOf =
  <T>(fields: Fields<T>): Is<T> =>
  (data): data is T =>
    isRecord(data) &&
    Object.keys(data).every((key) => Object.hasOwn(fields, key)) &&
    Object.entries<Is<unknown>>(fields).every(([key, is]) => is(data[key]))

/** Some of these ids, each with one of what it says. */
const areOf =
  <T>(ids: ReadonlySet<string>, is: Is<T>): Is<Readonly<Record<string, T>>> =>
  (data): data is Readonly<Record<string, T>> =>
    isRecord(data) &&
    Object.entries(data).every(([id, each]) => ids.has(id) && is(each))

const listOf =
  <T>(is: Is<T>): Is<readonly T[]> =>
  (data): data is readonly T[] =>
    // Spread, as `every` passes over gaps in a list.
    Array.isArray(data) && data.length <= MOST_IN_LIST && [...data].every(is)

/** A list in which nothing comes twice. */
const setOf = <T extends string>(is: Is<T>): Is<readonly T[]> =>
  where(listOf(is), (list) => new Set(list).size === list.length)

const maybe =
  <T>(is: Is<T>): Is<T | undefined> =>
  (data): data is T | undefined =>
    data === undefined || is(data)

const orNull =
  <T>(is: Is<T>): Is<T | null> =>
  (data): data is T | null =>
    data === null || is(data)

const isWhole: Is<number> = (data): data is number => Number.isInteger(data)

/** One of which something more is so. */
const where =
  <T>(is: Is<T>, isSo: (value: T) => boolean): Is<T> =>
  (data): data is T =>
    is(data) && isSo(data)

const whole =
  (least: number, most: number): Is<number> =>
  (data): data is number =>
    isWhole(data) && data >= least && data <= most

/** One of the keys of a record. */
const keyOf =
  <K extends string>(record: Readonly<Record<K, unknown>>): Is<K> =>
  (data): data is K =>
    typeof data === "string" && Object.hasOwn(record, data)

/** The answers a player can give a guest, which closing a page is not. */
const ANSWERS: Readonly<Record<string, true>> = Object.fromEntries([
  ...Object.values(DIALOGUE).flatMap(({ choices }) =>
    choices.map(({ id }) => [id, true]),
  ),
  ["rightWithYou", true],
])

const KIND_WORDS: Readonly<Record<KindWordId, 0>> = {
  ...{ goodMorning: 0, goodAfternoon: 0, goodEvening: 0 },
  ...{ haveANiceDay: 0, haveANiceEvening: 0, sleepWell: 0 },
  ...{ enjoyYourStay: 0, safeTravels: 0 },
}
const HUSH: Readonly<Record<HushId, 0>> = { keepItDown: 0 }
const GOOSE_WORDS: Readonly<Record<GooseWordId, 0>> = {
  ...{ ouch: 0, itFollowsMe: 0, shutTheDoor: 0 },
}
const OWN_WORDS: Readonly<Record<OwnWordId, 0>> = {
  ...{ andStayOut: 0, theDoor: 0, andStayShut: 0, theLights: 0 },
  neverAgain: 0,
}
/** All that a player can have over their head. */
const SAID: Readonly<Record<string, unknown>> = {
  ...{ ...ANSWERS, ...KIND_WORDS, ...HUSH, ...OWN_WORDS, ...GOOSE_WORDS },
}

const isBoolean: Is<boolean> = (data) => typeof data === "boolean"
const isTrue: Is<true> = (data) => data === true
const isId: Is<string> = (data): data is string =>
  typeof data === "string" && data !== "" && data.length <= LONGEST_ID

const isOutburst = keyOf<Outburst>({
  ...{ whatAreYouDoing: 0, comeBackLater: 0, dontYouKnock: 0, doYouMind: 0 },
})

const isPlan = keyOf<Guest["plan"]>({
  ...{
    comeIn: 0,
    wait: 0,
    walk: 0,
    inspect: 0,
    stay: 0,
    return: 0,
    complain: 0,
  },
  ...{ bringKey: 0, checkOut: 0, leave: 0 },
  ...{ goOut: 0, out: 0, comeBack: 0 },
  ...{ goSit: 0, sit: 0, goUp: 0, getCoffee: 0, atMachine: 0 },
})

const WRONG: Readonly<Record<Wrong, 0>> = { bed: 0, floor: 0, both: 0 }
const isWrong = keyOf(WRONG)
const isReason = keyOf<Reason>({
  ...{
    couldChoose: 0,
    ...WRONG,
    longWait: 0,
    disturbed: 0,
    woken: 0,
    hungover: 0,
    heardSinging: 0,
    ignored: 0,
    sawLitter: 0,
    sawCobwebs: 0,
    sawBrokenFloor: 0,
    doorLeftOpen: 0,
    mouse: 0,
    mouseGoneAtOnce: 0,
    sawMouse: 0,
    gooseBit: 0,
    lateWish: 0,
    madeUp: 0,
    notMadeUp: 0,
    noCoffee: 0,
  },
})

const isLinenKind = keyOf<Linen["is"]>({ used: 0, wet: 0, clean: 0 })
const isWant = keyOf<Want>({ towel: 0, toilet: 0, coffee: 0 })

const isIn = ({ from, to }: TimeRange, number: number) =>
  number >= from && number < to

/** Whether a guest may be in the hallway for a mouse. */
const isOutForMouse = (doing: Guest["doing"]) =>
  isInScene(doing) && doing !== "toDoor" && doing !== "calmsDown"

/**
 * Whoever waits has no room yet, nor does who leaves without ever having had one.
 * Only who gave up on theirs comes back.
 * Only who is at the desk has an answer there, or none, and only who waits for a first
 * room can have been let down.
 * Who has asked for something has called, and stays on in their room.
 * Who does something in their room stays there, and so does who was here from the start, for
 * whom nothing was wrong with it.
 * Nobody gets a room before somebody has talked to them.
 * Only who is here to party has a hangover, or wanted quiet for it as they were bothered.
 * Only who comes back from there is drunk.
 * Nobody goes down to sit in the lobby with a hangover, or while they wait for a
 * towel.
 */
const isLikely = (guest: Guest) => {
  const { plan, room, wrong, waited, answer, wasHere, doing } = guest
  if ((answer || guest.kept) && !isAtFrontDesk(guest)) return false
  if (answer === "letDown" && plan !== "wait") return false
  if (guest.seesLitter !== undefined && guest.sawLitter) return false
  if (guest.nearWebs !== undefined && guest.sawCobwebs) return false
  if (guest.nearBoards !== undefined && guest.sawBrokenFloor) return false
  if (guest.wants && !isStayingOn(guest)) return false
  if (guest.bitten && !guest.gooseBit) return false
  if (!isDoorLikely(guest)) return false
  if ((guest.hungover || guest.wantedQuiet) && !isHereToParty(guest))
    return false
  const { disturbed, woken, heardSinging } = guest
  if (guest.wantedQuiet && !disturbed && !woken && !heardSinging) return false
  if (guest.tipsy && !(guest.hungover && plan === "comeBack")) return false
  if (heardSinging && room === null) return false
  const hasAsked = guest.wants !== undefined || guest.lateWish === true
  if (!isWorkLikely(guest) || !isCoffeeLikely(guest)) return false
  if ((guest.madeUp || guest.notMadeUp) && room === null) return false
  if (hasAsked && (room === null || guest.calledAt === undefined)) return false
  if (wasHere && guest.cameLater) return false
  if (plan === "comeIn")
    return (
      guest.cameLater === true &&
      room === null &&
      wrong === null &&
      waited === null &&
      doing === undefined
    )
  if (plan === "wait" || (plan === "leave" && room === null))
    return room === null && wrong === null && doing === undefined
  const isGoing = plan === "bringKey" || plan === "checkOut" || plan === "leave"
  if (guest.seat !== undefined || isDownstairs(guest)) {
    if (!isSeatLikely(guest)) return false
  } else if (doing !== undefined && plan !== "stay") return false
  if (isInSeat(guest) && !isDownstairs(guest)) return false
  // Nobody sleeps on their way, nor once they are up to check out.
  if (guest.abed && (plan !== "stay" || guest.checkOutAt !== undefined))
    return false
  if (wasHere && !isStayingOn(guest) && !isGoing) return false
  if (wasHere && wrong !== null) return false
  const isBack = plan === "return" || plan === "complain"
  return room !== null && waited !== null && !(isBack && wrong === null)
}

/**
 * Whether only the door of somebody who has a room is left open, and has cost them
 * once they have noticed.
 */
const isDoorLikely = (guest: Guest) => {
  const { doorLeft, doorLeftOpen, tellsOfDoor, room } = guest
  if (doorLeft !== undefined && !isStayingOn(guest)) return false
  if ((doorLeft === "noticed" || tellsOfDoor) && !doorLeftOpen) return false
  return !doorLeftOpen || room !== null
}

/**
 * Whether somebody works from the lobby as they can: only who is here for work does,
 * and not on their way out of the inn. They have still to leave their room to be made
 * up until they first go down, and all others only once they are out of it.
 */
const isWorkLikely = (guest: Guest) => {
  const { purpose, worksHere, shift, outing, leavesMess, plan } = guest
  if (worksHere && purpose !== "work") return false
  if (shift === undefined) return !leavesMess || isOnOuting(guest)
  return (
    worksHere === true &&
    outing === undefined &&
    shift.from < shift.until &&
    (plan === "stay" || isDownstairs(guest))
  )
}

/**
 * Whether only somebody who drinks coffee gets one, or has found none, and has a room
 * to come from. Whoever has a cup got it from the machine, and is done with it as they
 * get up from their seat.
 */
const isCoffeeLikely = (guest: Guest) => {
  const { craving, cup, noCoffee, plan, room } = guest
  const fetches = isFetchingCoffee(guest)
  if (guest.wants?.what === "coffee" && craving === undefined) return false
  if (cup === undefined && !noCoffee && !fetches) return true
  if (craving === undefined || room === null) return false
  return (
    cup === undefined ||
    plan === "atMachine" ||
    plan === "goSit" ||
    plan === "sit"
  )
}

/**
 * Whether somebody with a seat, or who comes back from it, does what they can then.
 * They have it from when they get up in their room until they are up from it.
 */
const isSeatLikely = ({ plan, doing, seat, ...guest }: Guest) => {
  if (guest.room === null || guest.wants) return false
  // With a hangover they come down only for a coffee.
  if (guest.hungover && !guest.craving) return false
  switch (plan) {
    case "stay": {
      const does = beforeUpset(doing)
      return (getsUp(does) ? does.then : does) === "toBed"
    }
    case "getCoffee":
    case "atMachine":
    case "goSit":
      return seat !== undefined && doing === undefined
    case "sit":
      return seat !== undefined && doing === "sitting"
    case "goUp":
      return seat === undefined
        ? doing === "toBed"
        : getsUp(doing) && doing.from === "seat" && doing.then === "toBed"
    default:
      return false
  }
}

const idsOf = (list: readonly Readonly<{ id: string }>[]) =>
  new Set(list.map(({ id }) => id))

/** Whether this data is a patch of mud, wherever it lies. */
export const isMudPatch = (config: Config = CONFIG): Is<Mud> =>
  recordOf<Mud>({
    x: isWhole,
    y: isWhole,
    id: isId,
    width: whole(1, config.mudPatch.width),
    height: whole(1, config.mudPatch.height),
    work: whole(0, config.mudWorkSteps - 1),
  })

/** The state in this data, or null if any of it is wrong. */
export const stateOf = (
  data: unknown,
  world: World,
  config: Config = CONFIG,
): GameState | null => {
  const isGuestRoom = keyOf(world.guestRooms)

  /** People, and the middle of mud, are in a room. */
  const isInRoom = (place: Place) => findRoom(world, place) !== undefined
  const place = { x: isWhole, y: isWhole }
  const isPlace = where(recordOf<Place>(place), isInRoom)

  const isMove = whole(-1, 1) as Is<-1 | 0 | 1>
  const isWay = where(listOf(isPlace), (way) => way.length > 0)

  const isPlayer = recordOf<Player>({
    id: isId,
    place: isPlace,
    tired: maybe(whole(1, config.running.steps)),
    puffs: maybe(whole(1, config.running.puffSteps)),
    workIn: maybe(whole(0, config.tapSteps)),
    talk: maybe(
      recordOf({
        guest: isId,
        line: keyOf<LineId>(DIALOGUE),
        since: whole(0, MOST_STEPS),
      }),
    ),
    said: maybe(
      recordOf({
        choice: keyOf<SaidId>(SAID),
        since: whole(0, MOST_STEPS),
        room: maybe(isGuestRoom),
      }),
    ),
    lastKindWord: maybe(keyOf(KIND_WORDS)),
    bitten: maybe(
      recordOf({
        left: whole(1, config.goose.yelpSteps),
        moveX: isMove,
        moveY: isMove,
      }),
    ),
    reads: maybe(whole(0, longestCeremony(config))),
    page: maybe(keyOf<NonNullable<Player["page"]>>({ mortgage: 0, shop: 0 })),
    owns: maybe(where(setOf(keyOf(config.shop)), (items) => items.length > 0)),
    inBed: maybe(whole(0, MOST_DAYS)),
    skips: maybe(isTrue),
    away: maybe(isTrue),
  })

  const isErrand = keyOf<Errand>({ toBed: 0, toDesk: 0, toDoor: 0 })
  const isRising = recordOf<Rising>({
    rises: whole(0, config.riseSteps - 1),
    from: keyOf({ bed: 0, desk: 0, seat: 0 }),
    then: isErrand,
  })
  const isDoingSimply = keyOf<Extract<Doing, string>>({
    ...{ sleeping: 0, reading: 0, working: 0, toBed: 0, toDesk: 0 },
    ...{ toDoor: 0, panics: 0, trembles: 0, calmsDown: 0, sitting: 0 },
  })
  const isDroppedSimply = keyOf<Extract<Upset["then"], string>>({
    ...{ reading: 0, working: 0, toBed: 0, toDesk: 0 },
  })
  /** What they go back to. Nobody drops what they do about a mouse. */
  const isDropped = (data: unknown): data is NonNullable<Upset["then"]> =>
    isDroppedSimply(data) ||
    (isRising(data) && data.then !== "toDoor" && data.from !== "seat")
  const isUpset = recordOf<Upset>({
    upset: whole(0, stepsIn(config.backToSleepMinutes, config) - 1),
    then: maybe(isDropped),
  })
  const isFleeing = recordOf<Fleeing>({
    flees: whole(0, config.panic.dashSteps),
  })
  const isDoing: Is<Doing> = (data) =>
    isDoingSimply(data) || isUpset(data) || isRising(data) || isFleeing(data)

  const { again, wakes } = config.singing
  /** They sing, or were asked not to. Who has begun again doesn't once more. */
  const isTipsy = where(
    recordOf<Tipsy>({
      voice: maybe(keyOf(wakes)),
      hushed: maybe(whole(0, MOST_STEPS)),
      again: maybe(whole(again.after.from, again.after.to - 1)),
    }),
    (tipsy) =>
      (tipsy.voice === undefined) === (tipsy.hushed !== undefined) &&
      !(tipsy.voice === "softly" && tipsy.again !== undefined),
  )

  const isDoorLeft = (data: unknown): data is NonNullable<Guest["doorLeft"]> =>
    data === "noticed" || whole(0, MOST_STEPS)(data)

  const isThrough = where(
    recordOf<NonNullable<Guest["through"]>>({
      from: keyOf(world.rooms),
      to: keyOf(world.rooms),
      shut: isBoolean,
    }),
    // Through a door there is
    ({ from, to }) =>
      world.rooms[from].doors.some((door) => door.to.room === to),
  )
  const isShift = recordOf<Shift>({
    from: whole(0, MOST_DAYS * MINUTES_PER_DAY),
    until: whole(0, MOST_DAYS * MINUTES_PER_DAY),
  })

  const isSaid = recordOf<NonNullable<Guest["says"]>>({
    line: keyOf<LineId>(DIALOGUE),
    since: whole(0, MOST_STEPS),
  })

  const isGuest = recordOf<Guest>({
    id: isId,
    look: whole(0, config.arrivals.looks - 1),
    personality: keyOf(config.personalities),
    trait: keyOf(config.traits),
    purpose: keyOf(config.purposes),
    worksHere: maybe(isTrue),
    tired: recordOf<Meter>({
      level: whole(0, config.tiredness.full),
      at: whole(0, MOST_DAYS * MINUTES_PER_DAY),
      rises: isWhole,
      falls: isWhole,
      isFalling: isBoolean,
    }),
    craving: maybe(
      recordOf<Craving>({
        level: whole(0, config.coffee.full),
        at: whole(0, MOST_DAYS * MINUTES_PER_DAY),
        rises: where(isWhole, (rises) => isIn(config.coffee.rises, rises)),
      }),
    ),
    restless: recordOf<Craving>({
      level: whole(0, config.restless.full),
      at: whole(0, MOST_DAYS * MINUTES_PER_DAY),
      rises: where(isWhole, (rises) => isIn(config.restless.rises, rises)),
    }),
    cup: maybe(whole(0, MOST_DAYS * MINUTES_PER_DAY)),
    noCoffee: maybe(isTrue),
    hungover: maybe(isTrue),
    tipsy: maybe(isTipsy),
    abed: maybe(isTrue),
    alarm: maybe(whole(0, MOST_DAYS * MINUTES_PER_DAY)),
    cameOn: whole(-MOST_DAYS, MOST_DAYS),
    checksOut: whole(0, MOST_DAYS),
    place: isPlace,
    plan: isPlan,
    doing: maybe(isDoing),
    seat: maybe(isId),
    busyUntil: maybe(whole(0, MOST_DAYS * MINUTES_PER_DAY)),
    checkOutAt: maybe(whole(0, MOST_DAYS * MINUTES_PER_DAY)),
    decided: maybe(whole(-MOST_DAYS, MOST_DAYS)),
    outing: maybe(
      recordOf<Outing>({
        at: whole(0, MOST_DAYS * MINUTES_PER_DAY),
        lasts: whole(0, MINUTES_PER_DAY),
      }),
    ),
    walked: maybe(isTrue),
    shift: maybe(isShift),
    wants: maybe(
      where(
        recordOf<Wish>({
          what: isWant,
          since: whole(0, MOST_STEPS),
          work: maybe(whole(1, MOST_STEPS)),
        }),
        ({ what, work }) => work === undefined || what === "toilet",
      ),
    ),
    lateWish: maybe(isTrue),
    madeUp: maybe(isTrue),
    notMadeUp: maybe(isTrue),
    leavesMess: maybe(isTrue),
    calledAt: maybe(whole(0, MOST_DAYS * MINUTES_PER_DAY)),
    woken: maybe(whole(1, MOST_STEPS)),
    wasHere: maybe(isTrue),
    cameLater: maybe(isTrue),
    room: orNull(isGuestRoom),
    asked: isBoolean,
    moved: isBoolean,
    wrong: orNull(isWrong),
    looked: whole(0, config.inspectSteps - 1),
    wet: isBoolean,
    mudLeft: maybe(whole(1, config.mudPatches)),
    hallMud: maybe(
      whole(config.hallMud.along.from, config.hallMud.along.to - 1),
    ),
    sinceMud: whole(0, config.mudEvery - 1),
    waited: orNull(whole(0, config.longWaitSteps)),
    unanswered: whole(0, MOST_STEPS),
    answer: maybe(
      keyOf<NonNullable<Guest["answer"]>>({
        ...{ none: 0, given: 0, told: 0, letDown: 0 },
      }),
    ),
    kept: maybe(whole(1, stepsIn(config.keptWaitingMinutes, config) - 1)),
    says: maybe(isSaid),
    passed: maybe(isTrue),
    lastOutburst: maybe(isOutburst),
    disturbed: maybe(isTrue),
    heardSinging: maybe(isTrue),
    wantedQuiet: maybe(isTrue),
    ignored: maybe(isTrue),
    seesLitter: maybe(whole(1, config.minds.steps - 1)),
    sawLitter: maybe(isTrue),
    sawMouse: maybe(isTrue),
    gooseBit: maybe(keyOf({ first: 0, later: 0 })),
    bitten: maybe(
      recordOf<NonNullable<Guest["bitten"]>>({
        steps: whole(0, MOST_STEPS),
        back: maybe(isPlace),
        way: maybe(isWay),
        returns: maybe(isTrue),
      }),
    ),
    nearWebs: maybe(whole(1, config.shabby.looks - 1)),
    nearBoards: maybe(whole(1, config.shabby.looks - 1)),
    sawCobwebs: maybe(isTrue),
    sawBrokenFloor: maybe(isTrue),
    doorLeft: maybe(isDoorLeft),
    doorLeftOpen: maybe(isTrue),
    tellsOfDoor: maybe(isTrue),
    helpedAt: maybe(whole(0, MOST_STEPS)),
    mouseSteps: maybe(whole(0, mostMouseSteps(config))),
    through: maybe(isThrough),
  })
  const isMinute = whole(0, MOST_DAYS * MINUTES_PER_DAY)
  const isSmoking: Is<"onWay" | number> = (data) =>
    data === "onWay" || isMinute(data)
  const isMaid = where(
    recordOf<Maid>({
      random: whole(0, 2 ** 32 - 1),
      day: whole(-1, MOST_DAYS),
      shift: maybe(where(isShift, ({ from, until }) => from < until)),
      here: maybe(
        recordOf<NonNullable<Maid["here"]>>({
          place: isPlace,
          through: maybe(isThrough),
          room: maybe(keyOf(world.guestRooms)),
          busy: maybe(recordOf({ id: isId, steps: whole(1, MOST_STEPS) })),
          smokes: maybe(isSmoking),
          says: maybe(isSaid),
        }),
      ),
    }),
    // She is only there on a day on which she comes.
    ({ here, shift }) => here === undefined || shift !== undefined,
  )

  /** In the room they do something in, or out in the hallway for a mouse. */
  const isWhereTheyStay = ({
    room,
    doing,
    place,
  }: Guest & { room: string }) => {
    if (findRoom(world, place) === room) return true
    if (!isOutForMouse(doing)) return false
    const { hallwayEntrance } = world.guestRooms[room]
    return findRoom(world, place) === roomAt(world, hallwayEntrance)
  }
  /** Who sits, or gets up from there, is in their seat. */
  const isWhereTheySit = (guest: Guest) => {
    if (!isInSeat(guest)) return true
    const down = seatWith(world, guest.seat)?.down
    return guest.place.x === down?.x && guest.place.y === down.y
  }
  const isAtMachine = ({ x, y }: Place) =>
    x === world.coffee?.beside.x && y === world.coffee.beside.y
  /** Nobody is at a desk that there isn't, or on their way to it, or out but in the inn. */
  const isPossible = (guest: Guest) => {
    const { room, doing, place } = guest
    // Where they come back from
    const { wayOut } = world
    if (isOut(guest) && (place.x !== wayOut?.x || place.y !== wayOut.y))
      return false
    if (guest.plan === "atMachine") return isAtMachine(place)
    if (isDownstairs(guest)) return isWhereTheySit(guest)
    if (room === null || doing === undefined) return true
    const does = beforeUpset(doing)
    const isForDesk =
      isAtDesk(guest) || (getsUp(does) ? does.then : does) === "toDesk"
    return (
      isWhereTheyStay({ ...guest, room }) &&
      !(isForDesk && wayToDesk(world, room) === null) &&
      !(isUpForMouse(doing) && !world.guestRooms[room].mouse)
    )
  }
  /** Nobody is out for a mouse, or calms down, before it has frightened them. */
  const isFrightenedRight = ({ doing, mouseSteps }: Guest) =>
    mouseSteps !== undefined || !isInScene(doing) || doing === "toDoor"
  /** Only who is drunk sings, and that ends as they come into their room. */
  const isSungRight = ({ says, tipsy, place, room }: Guest) => {
    if (tipsy && findRoom(world, place) === room) return false
    if (!says || !DIALOGUE[says.line].sung) return true
    const song: readonly LineId[] = tipsy?.voice ? SONG[tipsy.voice] : []
    return song.includes(says.line)
  }
  /** They tire and rest as somebody of their trait can. */
  const hasOwnRates = ({ trait, tired }: Guest) => {
    const { rises, falls } = config.traits[trait]
    return isIn(rises, tired.rises) && isIn(falls, tired.falls)
  }
  /** They get less tired as they sleep, and only then. */
  const restsAsleep = (guest: Guest) =>
    guest.tired.isFalling === isAsleep(guest) &&
    (guest.abed || !isAsleep(guest))
  const isLikelyGuest = (guest: Guest) =>
    isLikely(guest) &&
    restsAsleep(guest) &&
    hasOwnRates(guest) &&
    isFrightenedRight(guest) &&
    isSungRight(guest) &&
    guest.unanswered <= patienceOf(guest, config) &&
    guest.cameOn < guest.checksOut &&
    (guest.passed === undefined || isOnAWalk(guest)) &&
    isPossible(guest)

  const isMud = where(isMudPatch(config), (mud) => isInRoom(middleOf(mud)))

  const fixtures = Object.values(world.rooms).flatMap((room) => room.fixtures)
  const litter = Object.values(world.rooms).flatMap((room) => room.litter)
  const litterIds = idsOf(litter)
  type Lying = Extract<Whereabouts, { kind: "floor" }>
  /** On a floor of the inn, with its middle in a room, if it is this size. */
  const isLyingOf = ({ width, height }: Size): Is<Lying> =>
    where(
      recordOf<Lying>({ kind: keyOf({ floor: 0 }), x: isWhole, y: isWhole }),
      ({ x, y }) => isInRoom(middleOf({ x, y, width, height })),
    )
  const isCarried = recordOf<Extract<Whereabouts, { kind: "carried" }>>({
    kind: keyOf({ carried: 0 }),
    by: isId,
  })
  /** On a floor, in hand, or put away, or used or in the wash if it is towels. */
  const isWhereabouts = (thing: Litter): Is<Whereabouts> => {
    const isLying = isLyingOf(thing)
    const isPutAway = recordOf<Extract<Whereabouts, { kind: "putAway" }>>({
      kind: keyOf({ putAway: 0 }),
    })
    const isToReplace = (data: unknown) =>
      recordOf<Extract<Whereabouts, { kind: "used" }>>({
        kind: keyOf({ used: 0 }),
      })(data) ||
      recordOf<Extract<Whereabouts, { kind: "inWash" }>>({
        kind: keyOf({ inWash: 0 }),
      })(data)
    return (data): data is Whereabouts =>
      isLying(data) ||
      isCarried(data) ||
      isPutAway(data) ||
      (thing.kind === "towels" && isToReplace(data))
  }
  /** Bags, towels, cups or linen of one of these sizes by their ids, which no thing of the inn has. */
  const isLoose = (
    sizeOf: (id: string) => Size,
  ): Is<Readonly<Record<string, Loose>>> => {
    const isLying = (id: string, at: unknown) => isLyingOf(sizeOf(id))(at)
    return (data): data is Readonly<Record<string, Loose>> =>
      isRecord(data) &&
      Object.keys(data).length <= MOST_IN_LIST &&
      Object.entries(data).every(
        ([id, at]) =>
          isId(id) && !litterIds.has(id) && (isLying(id, at) || isCarried(at)),
      )
  }
  /** As many sheets or towels as there can be: far fewer, but nobody counts on it. */
  const isStock = whole(0, MOST_IN_LIST)
  const isLoad = where(
    recordOf<Load>({
      ...{ sheets: whole(0, 1), towels: isStock },
      until: whole(0, MOST_DAYS * MINUTES_PER_DAY),
    }),
    ({ sheets, towels }) => sheets + towels > 0,
  )
  /** Only of rooms that have any */
  const isLent: Is<Laundry["lent"]> = (data): data is Laundry["lent"] =>
    isRecord(data) &&
    Object.entries(data).every(
      ([room, count]) => isGuestRoom(room) && isStock(count) && count > 0,
    )
  const isLaundry = recordOf<Laundry>({
    ...{ sheets: whole(0, linenIdsOf(world, config).length), towels: isStock },
    lent: isLent,
    ...{ washer: orNull(isLoad), dryer: orNull(isLoad) },
  })
  /** The same for linen, which says what it is too, */
  const isLinen: Is<GameState["linen"]> = (
    data,
  ): data is GameState["linen"] => {
    if (!isRecord(data)) return false
    const all = Object.entries(data)
    return (
      all.every(([, each]) => isRecord(each) && isLinenKind(each.is)) &&
      isLoose(() => config.linen.size)(
        Object.fromEntries(
          all.map(([id, each]) => {
            const { is: _, ...at } = each as Linen
            void _
            return [id, at]
          }),
        ),
      )
    )
  }
  /** and for towels, which say how many they are. */
  const areTowels: Is<GameState["towels"]> = (
    data,
  ): data is GameState["towels"] => {
    if (!isRecord(data)) return false
    const all = Object.entries(data)
    return (
      all.every(
        ([, each]) =>
          isRecord(each) &&
          isLinenKind(each.is) &&
          isStock(each.count) &&
          each.count > 0,
      ) &&
      isLoose(() => config.towel.size)(
        Object.fromEntries(
          all.map(([id, each]) => {
            const { is: _, count: __, ...at } = each as Towels
            void [_, __]
            return [id, at]
          }),
        ),
      )
    )
  }
  const isFixture = ({ type, workSteps }: (typeof fixtures)[number]) =>
    where(
      recordOf<FixtureState>({
        done: isBoolean,
        work: whole(0, workSteps - 1),
        linen: maybe(keyOf({ used: 0, none: 0 })),
      }),
      // Only a bed has linen, and a used one isn't made before it is stripped.
      ({ done, work, linen }) =>
        !(done && work > 0) &&
        (linen === undefined || (type === "bed" && !done)) &&
        !(linen === "used" && work > 0),
    )

  const { sits, breath } = config.mouse
  const isMouse = recordOf<Mouse>({
    place: isPlace,
    random: whole(0, 2 ** 32 - 1),
    way: maybe(isWay),
    flees: maybe(isTrue),
    sits: whole(0, Math.max(sits.to, breath.to)),
  })
  const isMouseState: Is<MouseState> = (data): data is MouseState =>
    data === "notYet" || data === "gone" || isMouse(data)

  const isPerson = recordOf<Person>({
    kind: keyOf({ player: 0, guest: 0 }),
    id: isId,
  })
  const isGooseLoose = recordOf<Goose>({
    place: isPlace,
    does: keyOf<Goose["does"]>({
      ...{ storms: 0, honks: 0, stalks: 0, hisses: 0, charges: 0, skids: 0 },
      ...{ gloats: 0, bangs: 0, struts: 0, leaves: 0 },
    }),
    since: whole(0, MOST_STEPS),
    after: maybe(isPerson),
    last: maybe(isPerson),
    to: maybe(isPlace),
    way: maybe(isWay),
    door: maybe(isId),
  })
  /** It comes by the front door, so not to an inn without one. */
  const isGoose: Is<GooseState> = (data): data is GooseState =>
    data === "notYet" ||
    data === "gone" ||
    (isGooseLoose(data) &&
      frontDoorOf(world) !== undefined &&
      (data.door === undefined || doorIds.has(data.door)))
  const doorIds = idsOf(
    Object.values(world.rooms).flatMap(({ doors }) => doors),
  )

  const isPowerCut = recordOf<Extract<Power, { out: number }>>({
    out: whole(0, MOST_STEPS),
    work: whole(0, config.power.workSteps - 1),
  })
  const isPowerBack = recordOf<Extract<Power, { back: number }>>({
    back: whole(0, MOST_STEPS),
  })
  const isPower: Is<Power> = (data): data is Power =>
    isPowerCut(data) || isPowerBack(data)
  const isWind = recordOf<NonNullable<GameState["wind"]>>({
    blows: whole(0, MOST_STEPS + config.firstDay.gustSteps),
    again: maybe(whole(0, MOST_STEPS + config.firstDay.gustSteps)),
    over: maybe(whole(0, MOST_STEPS)),
  })
  const isTold = recordOf<Extract<Visit, { told: number }>>({
    told: whole(0, MOST_STEPS),
  })
  const isServed = recordOf<Extract<Visit, { served: number }>>({
    served: whole(0, MOST_STEPS),
    alone: maybe(isTrue),
  })
  const isVisit: Is<Visit> = (data): data is Visit =>
    isTold(data) || isServed(data)
  /** The step since whose state it is out, or back. */
  const sinceOf = (power: Power) => ("out" in power ? power.out : power.back)

  const websOfInn = idsOf(
    Object.values(world.rooms).flatMap(({ webs = [] }) => webs),
  )
  const isSwept = recordOf<Extract<WebState, { work: number }>>({
    work: whole(1, config.cobweb.workSteps - 1),
  })
  const isGone = recordOf<Extract<WebState, { backAt: number }>>({
    backAt: whole(0, MOST_DAYS * MINUTES_PER_DAY),
  })
  const isWeb: Is<WebState> = (data): data is WebState =>
    isSwept(data) || isGone(data)

  const isBegun = recordOf<Exclude<BoardState, string>>({
    work: whole(1, config.board.workSteps - 1),
  })
  const isBoard: Is<BoardState> = (data): data is BoardState =>
    data === "mended" || isBegun(data)

  const isHolder: Is<KeyHolder> = (data) => data === "rack" || isPerson(data)

  const isCall = where(
    recordOf<Call>({
      at: whole(0, MOST_DAYS * MINUTES_PER_DAY),
      by: maybe(isId),
      what: maybe(isWant),
      missed: maybe(whole(1, config.phone.tries - 1)),
    }),
    ({ by, what, missed }) =>
      by === undefined
        ? what === undefined && missed === undefined
        : what !== undefined,
  )
  const isPhone = where(
    recordOf<Phone>({
      random: whole(0, 2 ** 32 - 1),
      day: whole(-1, MOST_DAYS),
      calls: listOf(isCall),
      last: maybe(isWant),
      rings: maybe(recordOf({ by: isId, since: whole(0, MOST_STEPS) })),
    }),
    ({ calls }) => world.phone !== undefined || calls.length === 0,
  )

  /** Each comes at a time at which one does, one after another, and no more than ever do. */
  const isArrivals = ({ came, due }: Arrivals) => {
    const { onDays, apart } = config.arrivals
    // They may have been held back: see firstDay.ts.
    const comes = { ...config.arrivals.comes, to: config.firstDay.quiet }
    const dueOn = (day: number) =>
      due.filter((at) => Math.floor(at / MINUTES_PER_DAY) === day).length
    return (
      came + due.length <= onDays.reduce((sum, each) => sum + each, 0) &&
      due.every((at) => isIn(comes, at % MINUTES_PER_DAY)) &&
      due.every((at, i) => i === 0 || at - due[i - 1] >= apart) &&
      due.every((at) => {
        const day = Math.floor(at / MINUTES_PER_DAY)
        return dueOn(day) <= (onDays[day] ?? 0)
      })
    )
  }

  const isState = recordOf<GameState>({
    step: whole(0, MOST_STEPS),
    playFrom: orNull(whole(0, MOST_STEPS)),
    random: whole(0, 2 ** 32 - 1),
    players: listOf(isPlayer),
    fixtures: recordOf(
      Object.fromEntries(
        fixtures.map((fixture) => [fixture.id, isFixture(fixture)]),
      ),
    ),
    mice: recordOf(
      Object.fromEntries(
        Object.entries(world.guestRooms).flatMap(([room, { mouse }]) =>
          mouse ? [[room, isMouseState]] : [],
        ),
      ),
    ),
    goose: isGoose,
    litter: recordOf(
      Object.fromEntries(
        litter.map((thing) => [thing.id, isWhereabouts(thing)]),
      ),
    ),
    bins: recordOf(
      Object.fromEntries(
        Object.entries(world.rooms).flatMap(([room, { bin }]) =>
          bin ? [[room, whole(0, config.binHolds)]] : [],
        ),
      ),
    ),
    cans: recordOf(
      Object.fromEntries(
        Object.entries(world.rooms).flatMap(([room, { can }]) =>
          can ? [[room, whole(0, config.canHolds)]] : [],
        ),
      ),
    ),
    bags: isLoose((id) => bagSizeOf(id, config)),
    towels: areTowels,
    cups: isLoose(() => config.coffee.cupSize),
    linen: isLinen,
    laundry: isLaundry,
    fire: recordOf<Fire>({
      fed: whole(0, MOST_DAYS * MINUTES_PER_DAY),
      work: whole(0, config.fire.workSteps - 1),
    }),
    power: orNull(isPower),
    wind: orNull(isWind),
    visit: orNull(isVisit),
    pileUp: maybe(isWhole),
    webs: areOf(websOfInn, isWeb),
    boards: areOf(brokenIn(world), isBoard),
    keys: recordOf(
      Object.fromEntries(
        Object.keys(world.guestRooms).map((room) => [room, isHolder]),
      ),
    ),
    doors: recordOf(
      Object.fromEntries(
        Object.values(world.rooms).flatMap((room) =>
          room.doors.map(({ id }) => [id, isBoolean]),
        ),
      ),
    ),
    mud: listOf(isMud),
    guests: listOf(where(isGuest, isLikelyGuest)),
    arrivals: where(
      recordOf<Arrivals>({
        came: whole(0, MOST_IN_LIST),
        due: listOf(whole(0, MOST_DAYS * MINUTES_PER_DAY)),
      }),
      isArrivals,
    ),
    phone: isPhone,
    maid: isMaid,
    payments: listOf(
      recordOf<Payment>({
        guest: isId,
        room: isGuestRoom,
        amount: whole(0, MOST_MONEY),
        stars: whole(config.stars.least, config.stars.most),
        reasons: setOf(isReason),
        paidAt: whole(0, MOST_STEPS),
      }),
    ),
    spent: recordOf<GameState["spent"]>({
      mortgage: whole(0, MOST_MONEY),
      shop: whole(0, MOST_MONEY),
      wages: whole(0, MOST_MONEY),
    }),
  })
  if (!isState(data)) return null

  const { step, playFrom, players, keys, mud, guests, litter: things } = data
  const { bags, towels, cups, linen, laundry } = data
  const linenIds = linenIdsOf(world, config)
  /** All that are on no bed. */
  const sheets =
    laundry.sheets +
    Object.keys(linen).length +
    (laundry.washer?.sheets ?? 0) +
    (laundry.dryer?.sheets ?? 0)
  /** All that are neither on a rail nor on the floor of their room. */
  const allTowels = [
    ...Object.values(towels).map(({ count }) => count),
    ...Object.values(laundry.lent),
    ...[laundry.washer?.towels ?? 0, laundry.dryer?.towels ?? 0],
  ].reduce((sum, count) => sum + count, laundry.towels)
  const cupIds = [
    ...cupIdsOf(config),
    ...world.seats.map(({ id }) => usedCupIdOf(id)),
  ]
  /** The ids of bags out of a bin, and of big ones out of a can, at the first step. */
  const bagIds = Object.entries(world.rooms).flatMap(([room, { bin, can }]) => [
    ...(bin ? [bagIdOf(room, 0)] : []),
    ...(can ? [bigBagIdOf(room, 0)] : []),
  ])
  /** Whether an id is one of these, but from a step before this one: see `bagIdOf`. */
  const isIdOf = (id: string, firsts: readonly string[]) =>
    firsts.some((first) => {
      const before = first.slice(0, -1)
      const at = id.slice(before.length)
      return (
        id.startsWith(before) && /^(0|[1-9]\d*)$/.test(at) && Number(at) < step
      )
    })
  const { payments, mice, arrivals, visit } = data
  /** Who came in during play is one of as many as have, by their number. */
  const newIds = new Set(
    Array.from({ length: arrivals.came }, (_, i) => newGuestId(i + 1)),
  )
  /** Nobody is out for a mouse that hasn't come. */
  const isOutTooSoon = ({ room, doing }: Guest) =>
    isOutForMouse(doing) && room !== null && mice[room] === "notYet"
  const seats = guests.flatMap(({ seat }) => seat ?? [])
  const { day, calls, rings } = data.phone
  const now = minutesAt(playStepAt(data), config)
  const today = dayOf(now, config)
  const callers = calls.flatMap(({ by }) => by ?? [])
  const onPhone = [
    ...(rings ? [rings.by] : []),
    ...players.filter(isOnPhone).flatMap(({ talk }) => talk?.guest ?? []),
  ]
  const ids = { player: idsOf(players), guest: idsOf(guests) }
  const talkedTo = players.flatMap(({ talk }) => talk?.guest ?? [])
  const carriersOf = (all: Readonly<Record<string, Whereabouts>>) =>
    Object.values(all).flatMap((at) => (at.kind === "carried" ? [at.by] : []))
  const carriers = [things, bags, cups].flatMap(carriersOf)
  const linenCarriers = [linen, towels].flatMap(carriersOf)
  const payers = new Set(payments.map(({ guest }) => guest))
  const content = idsOf(guests.filter(({ wrong }) => wrong === null))
  const isWindInTime = (wind: GameState["wind"]) => {
    if (!wind) return true
    const { blows, again = blows, over = step } = wind
    const latest = step + config.firstDay.gustSteps
    return blows <= latest && again <= latest && over <= step
  }
  const isRight =
    (playFrom === null || playFrom <= step) &&
    players.length > 0 &&
    data.fire.fed <= now &&
    (data.power === null || sinceOf(data.power) <= step) &&
    (data.pileUp === undefined || data.pileUp <= step) &&
    isWindInTime(data.wind) &&
    (visit === null || ("told" in visit ? visit.told : visit.served) <= step) &&
    ids.player.size === players.length &&
    ids.guest.size === guests.length &&
    idsOf([...fixtures, ...mud]).size === fixtures.length + mud.length &&
    !guests.some(isOutTooSoon) &&
    // Each has a seat of their own, and nobody goes to one while a mouse is to come.
    seats.every((id) => seatWith(world, id)) &&
    new Set(seats).size === seats.length &&
    !guests.some(
      (guest) =>
        (guest.seat !== undefined || isDownstairs(guest)) &&
        isKeptByMouse(mice, guest),
    ) &&
    talkedTo.every(
      (id) => ids.guest.has(id) || (id === VISITOR && isWaiting(data, config)),
    ) &&
    guests.every(({ tired, craving, restless }) =>
      [tired, craving, restless].every((meter) => (meter?.at ?? 0) <= now),
    ) &&
    // They go to the coffee machine one at a time.
    guests.filter(isFetchingCoffee).length <= 1 &&
    guests.every(
      ({ decided, cameOn, outing, shift }) =>
        (decided === undefined || (decided >= cameOn && decided <= today)) &&
        [outing?.at, shift?.from].every(
          (goes) => goes === undefined || dayOf(goes, config) === decided,
        ),
    ) &&
    guests.every(
      ({ id, cameLater, cameOn }) =>
        !cameLater || (newIds.has(id) && cameOn >= 0 && cameOn <= today),
    ) &&
    guests.every(({ hungover }) => !hungover || isHangoverTime(now, config)) &&
    // Who begins again has by then.
    guests.every(
      ({ tipsy: { hushed = step, again = Infinity } = {} }) =>
        hushed <= step && step < hushed + again,
    ) &&
    guests.every(({ says }) => says === undefined || says.since <= step) &&
    // Sally answers a little after a player has begun to speak.
    (data.maid.here?.says?.since ?? 0) <= step + config.replySteps &&
    // Only an open door is left so.
    guests.every(
      ({ room, doorLeft }) =>
        doorLeft === undefined ||
        (room !== null &&
          data.doors[doorOf(world, room)?.id ?? ""] &&
          (doorLeft === "noticed" || doorLeft <= step)),
    ) &&
    guests.every(
      ({ wants, calledAt = 0 }) =>
        (wants === undefined || wants.since <= step) && calledAt <= now,
    ) &&
    // It has cost them by the step on which it is late.
    guests.every(
      ({ wants, lateWish }) =>
        !wants || lateWish === true || !isLate(wants, step, config),
    ) &&
    day <= today &&
    data.maid.day <= today &&
    callers.every((id) => ids.guest.has(id)) &&
    new Set(callers).size === callers.length &&
    (rings === undefined ||
      (callers.includes(rings.by) &&
        rings.since <= step &&
        step < rings.since + stepsIn(config.phone.ringMinutes, config))) &&
    // One phone, which rings for one guest or has one on it, if there is any.
    onPhone.length <= (world.phone ? 1 : 0) &&
    guests.every(
      (guest) => !onPhone.includes(guest.id) || canBeOnPhone(guest),
    ) &&
    // A line is said from a step that has come, or is a reply to an answer.
    players.every(
      ({ talk, said }) =>
        talk === undefined ||
        talk.since <= step ||
        talk.since === (said && said.since + config.replySteps),
    ) &&
    // An answer is over a head from its step, for so long.
    players.every(
      ({ said }) =>
        said === undefined ||
        (said.since <= step &&
          step < said.since + config.answerSteps &&
          said.choice in OFFERS === (said.room !== undefined)),
    ) &&
    new Set(talkedTo).size === talkedTo.length &&
    Object.keys(bags).every((id) => isIdOf(id, bagIds)) &&
    Object.keys(linen).every((id) => linenIds.includes(id)) &&
    // A machine is done after as long as it runs.
    (laundry.washer?.until ?? 0) <= now + config.linen.washes &&
    (laundry.dryer?.until ?? 0) <= now + config.linen.dries &&
    // There is linen for every stripped bed, or it could never be made.
    Object.keys(world.rooms).flatMap((room) => strippedIn(world, data, room))
      .length <= sheets &&
    Object.keys(towels).every((id) => towelIdsOf(config).includes(id)) &&
    Object.keys(cups).every((id) => cupIds.includes(id)) &&
    // Nor are there fewer towels than rails without any.
    Object.values(data.litter).filter(({ kind }) => kind === "inWash").length <=
      allTowels &&
    // Each carries one thing at a time, or sheets and towels.
    [...carriers, ...linenCarriers].every(
      (id) =>
        ids.player.has(id) || (id === SALLY && data.maid.here !== undefined),
    ) &&
    [
      [...carriers, ...carriersOf(linen)],
      [...carriers, ...carriersOf(towels)],
    ].every((each) => new Set(each).size === each.length) &&
    // They say what was wrong, so something must have been.
    players.every(
      ({ talk }) =>
        (talk?.line !== "complaint" && talk?.line !== "complaintAgain") ||
        !content.has(talk.guest),
    ) &&
    // The report is for who goes to bed.
    players.every(
      ({ reads, inBed }) => reads === undefined || inBed !== undefined,
    ) &&
    // What comes after it is closed as it is.
    players.every(
      ({ page, reads = Infinity }) =>
        page === undefined || reads <= config.closeSteps,
    ) &&
    // Nobody lends them any.
    moneyOf(data) >= 0 &&
    // Who is in bed does nothing else, and went there on a day that has come.
    players.every(
      ({ inBed, talk, workIn }) =>
        inBed === undefined ||
        (inBed <= today && talk === undefined && workIn === undefined),
    ) &&
    // A toilet works once it has had all of its work: more, if it has run over.
    guests.every(
      (guest) => (guest.wants?.work ?? 0) < stepsToUnblock(data, guest, config),
    ) &&
    // Each pays once.
    payers.size === payments.length &&
    payments.every(({ paidAt }) => paidAt <= step) &&
    // Whoever has paid is on their way out, or gone.
    guests.every(({ id, plan }) => plan === "leave" || !payers.has(id)) &&
    Object.entries(keys).every(
      ([map, holder]) =>
        holder === "rack" ||
        (holder.kind === "player"
          ? ids.player.has(holder.id)
          : (map === MASTER_BEDROOM &&
              holder.id === VISITOR &&
              visit !== null &&
              "served" in visit) ||
            guests.some(
              ({ id, room, plan }) =>
                id === holder.id && room === map && plan !== "leave",
            )),
    )
  return isRight ? data : null
}
