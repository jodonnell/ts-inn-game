import { isPercy } from "../named"
import { isStoryLine } from "./stories"
import {
  beforeUpset,
  isAsleep,
  isAtDesk,
  isInSeat,
  isRising as getsUp,
  isSleepwalking,
  wayToDesk,
} from "../beds"
import { PROOFS } from "../claims"
import { coursesOf, FILLINGS } from "../recipes"
import { MINUTES_PER_DAY, stepsIn } from "../clock"
import { CONFIG, type Config } from "../config"
import { DIALOGUE, type LineId } from "../dialogue"
import { ANSWERS, type Plumber } from "../plumberTalk"
import type { Claims } from "../guestState"
import type { HourOff } from "../guestState"
import { mostFedUp } from "../fedUp"
import type { Outburst } from "../intruding"
import type { Craving, Meter } from "../meters"
import { NO_LOOT, type Loot } from "../loot"
import type { Hiccups } from "../guestState"
import { BAT, MOUSE } from "../fears"
import { isInScene } from "../mice"
import { isOut } from "../outings"
import { isOnAWalk } from "../passingBy"
import { patienceOf } from "../personalities"
import { seatWith } from "../seats"
import { SONG } from "../singing"
import { WRAPPERS } from "../wrappers"
import type { Early } from "../guestState"
import { mostSleepwalkSteps } from "../sleepwalking"
import type {
  Breakfast,
  Course,
  Dish,
  Filling,
  Drink,
  Doing,
  Errand,
  Guest,
  Fleeing,
  Meal,
  Outing,
  Rising,
  Sleepwalking,
  Tipsy,
  Upset,
  Wish,
  Wrong,
} from "../state"
import { isDownstairs, type Reason } from "../stays"
import { hidingPlaces } from "../vanished"
import { findRoom, isInStreet, roomAt, type Place, type World } from "../world"
import {
  type Is,
  MOST_STEPS,
  MOST_DAYS,
  MOST_MONEY,
  recordOf,
  maybe,
  setOf,
  orNull,
  isWhole,
  listOf,
  where,
  whole,
  keyOf,
  isBoolean,
  isTrue,
  isId,
  isStep,
  isMinute,
  isDay,
  isIn,
} from "./is"
import { isOutForMouse, isLikely } from "./likely"
import { placesIn, isShift, SAID, isWant } from "./places"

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
  ...{ bringKey: 0, checkOut: 0, leave: 0, plumb: 0 },
  ...{ goAsk: 0, ask: 0, takesBed: 0 },
  ...{ goOut: 0, out: 0, comeBack: 0, stuck: 0 },
  ...{ getOut: 0, outside: 0, goIn: 0 },
  ...{ goSit: 0, sit: 0, stand: 0, goUp: 0, getCoffee: 0, atMachine: 0 },
  ...{ toPhone: 0, onPhone: 0 },
  ...{ toProtest: 0, protest: 0, goSteal: 0, potter: 0 },
  ...{ toAsk: 0, asks: 0, toShower: 0, showers: 0, toGripe: 0, gripes: 0 },
})

const isCourse = keyOf<Course>(CONFIG.recipes)
const isDish: Is<Dish> = (data): data is Dish =>
  data === "both" ||
  isCourse(data) ||
  (setOf(isCourse)(data) && data.length > 0)
const isFilling = (data: unknown): data is Filling =>
  FILLINGS.some((each) => each === data)
/** What is in a sandwich, which is never nothing. */
export const isSandwich: Is<readonly Filling[]> = (
  data,
): data is readonly Filling[] => setOf(isFilling)(data) && data.length > 0
const isMeal = keyOf<Meal>({
  ...{ good: 0, burnt: 0, late: 0, cold: 0, none: 0 },
})
const WRONG: Readonly<Record<Wrong, 0>> = {
  ...{ bed: 0, floor: 0, both: 0, pillow: 0, towels: 0 },
}
const isWrong = keyOf(WRONG)
/** What has moved the happiness of a guest. */
export const isReason = keyOf<Reason>({
  ...{
    couldChoose: 0,
    ...WRONG,
    longWait: 0,
    disturbed: 0,
    woken: 0,
    hungover: 0,
    heardSinging: 0,
    heardChoir: 0,
    heardWasher: 0,
    heardKaraoke: 0,
    heardHiccups: 0,
    hiccupsCured: 0,
    heardAlarm: 0,
    quarreled: 0,
    keptApart: 0,
    heardQuarrel: 0,
    washerBanged: 0,
    ignored: 0,
    sawLitter: 0,
    sawCobwebs: 0,
    sawBrokenFloor: 0,
    doorLeftOpen: 0,
    wrongRoom: 0,
    strangerCameIn: 0,
    foundInBed: 0,
    foundAsleep: 0,
    mouse: 0,
    mouseGoneAtOnce: 0,
    sawMouse: 0,
    sawRaccoon: 0,
    trevorHome: 0,
    trevorGone: 0,
    bat: 0,
    batOutAtOnce: 0,
    smelledSkunk: 0,
    inFoam: 0,
    wetBed: 0,
    gooseBit: 0,
    slipped: 0,
    stung: 0,
    heardBell: 0,
    heardDog: 0,
    dogWalked: 0,
    lostWay: 0,
    strangerIn: 0,
    stuckLong: 0,
    letOutSoon: 0,
    wetSlippers: 0,
    coldShower: 0,
    smokedOut: 0,
    sawGhost: 0,
    goodSeance: 0,
    snowed: 0,
    bobBack: 0,
    bobLost: 0,
    ...{ fedAtNight: 0, billedForFood: 0 },
    toddlerBack: 0,
    toddlerLate: 0,
    accused: 0,
    lateWish: 0,
    leftOut: 0,
    notReserved: 0,
    madeUp: 0,
    notMadeUp: 0,
    luggageSoon: 0,
    luggageLate: 0,
    carriedLuggage: 0,
    ...{ madePeace: 0, stillNotSpeaking: 0 },
    goodParty: 0,
    partySpoiled: 0,
    newBedSoon: 0,
    noNewBed: 0,
    noCoffee: 0,
    cookies: 0,
    bathrobes: 0,
    expectedMore: 0,
    goodBreakfast: 0,
    burntBreakfast: 0,
    lateBreakfast: 0,
    coldBreakfast: 0,
    noBreakfast: 0,
    coaxed: 0,
    carriedOut: 0,
    missedTaxi: 0,
    noTaxi: 0,
    likedLobby: 0,
    wasCold: 0,
    satIn: 0,
    ringBack: 0,
    ringLost: 0,
    hourEarly: 0,
    coopedUp: 0,
    keepsakesBack: 0,
    keepsakesLost: 0,
  },
})

const isHourOff: Is<HourOff> = (data): data is HourOff =>
  data === "unseen" ||
  data === "about" ||
  data === "foundOut" ||
  recordOf<Extract<HourOff, object>>({ told: isStep })(data)

/** Whether data is what a guest can be doing. */
const doingBy = (config: Config) => {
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
    upset: whole(
      0,
      stepsIn(
        Math.max(config.backToSleepMinutes, config.wrongHook.staysUpMinutes),
        config,
      ) - 1,
    ),
    then: maybe(isDropped),
  })
  const isFleeing = recordOf<Fleeing>({
    flees: whole(0, config.panic.dashSteps),
  })
  const isAsleepAbout = recordOf<Sleepwalking>({
    sleepwalks: keyOf({ about: 0, in: 0, lies: 0, home: 0, wakes: 0 }),
    steps: whole(0, mostSleepwalkSteps(config)),
    to: maybe(isId),
  })
  const isDoing: Is<Doing> = (data) =>
    isDoingSimply(data) ||
    isUpset(data) ||
    isRising(data) ||
    isFleeing(data) ||
    isAsleepAbout(data)

  const { again, wakes } = config.singing
  /** They sing, or were asked not to. Who has begun again doesn't once more. */
  const isTipsy = where(
    recordOf<Tipsy>({
      voice: maybe(keyOf(wakes)),
      hushed: maybe(isStep),
      again: maybe(whole(again.after.from, again.after.to - 1)),
    }),
    (tipsy) =>
      (tipsy.voice === undefined) === (tipsy.hushed !== undefined) &&
      !(tipsy.voice === "softly" && tipsy.again !== undefined),
  )

  const isDoorLeft = (data: unknown): data is NonNullable<Guest["doorLeft"]> =>
    data === "noticed" || isStep(data)
  const isExpected = (data: unknown): data is NonNullable<Guest["expects"]> =>
    data === "now" || isStep(data)
  return { isDoing, isTipsy, isDoorLeft, isExpected }
}

const isHiccups = recordOf<Hiccups>({
  ...{ until: isMinute, water: maybe(isMinute), wary: maybe(isMinute) },
  seen: listOf(recordOf({ player: isId, at: isMinute })),
})

const isLoot = keyOf(NO_LOOT)
/** Nobody is a thief with more than they take, or both on their way to it and with it. */
const isThief = ({ thief }: Config) =>
  where(
    recordOf<NonNullable<Guest["thief"]>>({
      took: recordOf<Readonly<Record<Loot, number>>>({
        towel: whole(0, thief.most.towel),
        sheets: whole(0, thief.most.sheets),
        mug: whole(0, thief.most.mug),
      }),
      nextAt: isMinute,
      goes: maybe(isLoot),
      carries: maybe(isLoot),
      caught: maybe(isTrue),
    }),
    ({ goes, carries, caught }) =>
      !(goes && carries) && !(caught && (goes ?? carries)),
  )

/** Whether data is the fields of a guest, whatever they say together. */
const fieldsOfGuest = (world: World, config: Config): Is<Guest> => {
  const { isPlace, isWay, isThrough, isGuestRoom } = placesIn(world)
  const { isDoing, isTipsy, isDoorLeft, isExpected } = doingBy(config)
  const isSaidOf = recordOf<NonNullable<Guest["says"]>>({
    ...SAID,
    room: maybe(isGuestRoom),
  })
  return recordOf<Guest>({
    id: isId,
    look: isWhole,
    personality: keyOf(config.personalities),
    trait: keyOf(config.traits),
    purpose: keyOf(config.purposes),
    worksHere: maybe(isTrue),
    reviews: maybe(isTrue),
    named: maybe(keyOf(config.named)),
    plumber: maybe(
      recordOf<Plumber>({
        ...{ isReal: isBoolean, knows: keyOf(ANSWERS) },
        jobs: maybe(
          recordOf<NonNullable<Plumber["jobs"]>>({
            rooms: listOf(isGuestRoom),
            steps: whole(0, config.plumber.workSteps - 1),
          }),
        ),
      }),
    ),
    tired: recordOf<Meter>({
      level: whole(0, config.tiredness.full),
      at: isMinute,
      rises: isWhole,
      falls: isWhole,
      isFalling: isBoolean,
    }),
    craving: maybe(
      recordOf<Craving>({
        level: whole(0, config.coffee.full),
        at: isMinute,
        rises: where(isWhole, (rises) => isIn(config.coffee.rises, rises)),
      }),
    ),
    restless: recordOf<Craving>({
      level: whole(0, config.restless.full),
      at: isMinute,
      rises: where(isWhole, (rises) => isIn(config.restless.rises, rises)),
    }),
    cup: maybe(isMinute),
    noCoffee: maybe(isTrue),
    coopedUp: maybe(isTrue),
    fedUp: maybe(whole(1, mostFedUp(config))),
    hungover: maybe(isTrue),
    tipsy: maybe(isTipsy),
    abed: maybe(isTrue),
    alarm: maybe(isMinute),
    hourOff: maybe(isHourOff),
    cameOn: whole(-MOST_DAYS, MOST_DAYS),
    checksOut: isDay,
    place: isPlace,
    plan: isPlan,
    doing: maybe(isDoing),
    seat: maybe(isId),
    pottersTo: maybe(isPlace),
    busyUntil: maybe(isMinute),
    checkOutAt: maybe(isMinute),
    wontLeave: maybe(
      keyOf<NonNullable<Guest["wontLeave"]>>({
        ...{ digsIn: 0, holdsOut: 0 },
        ...{ coaxed: 0, paid: 0, carriedOut: 0, gaveIn: 0 },
      }),
    ),
    trainAt: maybe(isMinute),
    decided: maybe(whole(-MOST_DAYS, MOST_DAYS)),
    outing: maybe(
      recordOf<Outing>({
        at: isMinute,
        lasts: whole(0, MINUTES_PER_DAY),
      }),
    ),
    duet: maybe(
      recordOf<NonNullable<Guest["duet"]>>({ with: isId, back: isMinute }),
    ),
    walked: maybe(isTrue),
    shift: maybe(isShift),
    asks: maybe(isWant),
    wants: maybe(
      where(
        recordOf<Wish>({
          what: isWant,
          since: isStep,
          work: maybe(whole(1, MOST_STEPS)),
        }),
        ({ what, work }) => work === undefined || what === "toilet",
      ),
    ),
    breakfast: maybe(
      where(
        recordOf<Breakfast>({
          what: isDish,
          fillings: maybe(isSandwich),
          by: isMinute,
        }),
        ({ what, fillings }) =>
          coursesOf(what).includes("sandwich") === (fillings !== undefined),
      ),
    ),
    ate: maybe(
      recordOf<NonNullable<Guest["ate"]>>({
        costs: whole(0, MOST_MONEY),
        were: setOf(isMeal),
      }),
    ),
    expects: maybe(isExpected),
    promised: maybe(isWant),
    onCall: maybe(recordOf({ by: isId, what: isWant, since: isStep })),
    tells: maybe(recordOf({ by: isId, also: maybe(isWant) })),
    stuckLong: maybe(isTrue),
    letOutSoon: maybe(isTrue),
    lateWish: maybe(isTrue),
    leftOut: maybe(isTrue),
    missedTaxi: maybe(isTrue),
    noTaxi: maybe(isTrue),
    hides: maybe(
      recordOf<NonNullable<Guest["hides"]>>({
        at: isId,
        until: isMinute,
        searched: maybe(setOf(isId)),
      }),
    ),
    shower: maybe(
      recordOf<NonNullable<Guest["shower"]>>({
        on: whole(0, MOST_DAYS),
        since: isStep,
        inTowel: maybe(isTrue),
      }),
    ),
    coldShower: maybe(isTrue),
    madeUp: maybe(isTrue),
    notMadeUp: maybe(isTrue),
    cookies: maybe(isTrue),
    bathrobes: maybe(isTrue),
    madePeace: maybe(isTrue),
    stillNotSpeaking: maybe(isTrue),
    goodParty: maybe(isTrue),
    partySpoiled: maybe(isTrue),
    leavesMess: maybe(isTrue),
    early: maybe(
      recordOf<Early>({
        until: isMinute,
        told: maybe(
          recordOf<NonNullable<Early["told"]>>({
            litter: maybe(isMinute),
            coffee: maybe(isMinute),
            webs: maybe(isMinute),
            boards: maybe(isMinute),
          }),
        ),
      }),
    ),
    likedLobby: maybe(isTrue),
    desperate: maybe(isTrue),
    calledAt: maybe(isMinute),
    awaitsLuggage: maybe(isStep),
    asksDown: maybe(isStep),
    luggageDown: maybe(keyOf({ brought: 0, carried: 0 })),
    luggageCame: maybe(keyOf({ soon: 0, inTime: 0, late: 0 })),
    woken: maybe(whole(1, MOST_STEPS)),
    wasHere: maybe(isTrue),
    cameLater: maybe(isTrue),
    booked: maybe(keyOf(config.bookings.callers)),
    reserves: maybe(isGuestRoom),
    bids: maybe(isGuestRoom),
    claims: maybe(
      recordOf<Claims>({
        room: isGuestRoom,
        proof: keyOf(PROOFS),
        sitsIn: maybe(isTrue),
      }),
    ),
    satIn: maybe(isTrue),
    shelters: maybe(isTrue),
    room: orNull(isGuestRoom),
    fineBed: maybe(isTrue),
    sentTo: maybe(isGuestRoom),
    wrongRoom: maybe(isTrue),
    strangerCameIn: maybe(isTrue),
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
    unanswered: isStep,
    answer: maybe(
      keyOf<NonNullable<Guest["answer"]>>({
        ...{ none: 0, given: 0, told: 0, letDown: 0 },
      }),
    ),
    promisedKey: maybe(isStep),
    kept: maybe(whole(1, stepsIn(config.keptWaitingMinutes, config) - 1)),
    says: maybe(isSaidOf),
    toTell: maybe(isStoryLine),
    passed: maybe(isTrue),
    snack: maybe(
      where(
        recordOf<NonNullable<Guest["snack"]>>({
          day: isDay,
          dropsAt: maybe(isStep),
          left: maybe(keyOf(Object.fromEntries(WRAPPERS.map((id) => [id, 0])))),
        }),
        ({ dropsAt, left }) => dropsAt === undefined || left === undefined,
      ),
    ),
    lastOutburst: maybe(isOutburst),
    disturbed: maybe(isTrue),
    heardSinging: maybe(isTrue),
    heardChoir: maybe(isTrue),
    heardWasher: maybe(isTrue),
    heardKaraoke: maybe(isTrue),
    heardAlarm: maybe(isTrue),
    quarreled: maybe(isTrue),
    keptApart: maybe(isTrue),
    heardQuarrel: maybe(isTrue),
    washerBanged: maybe(isTrue),
    wantedQuiet: maybe(isTrue),
    heardHiccups: maybe(isTrue),
    hiccupsCured: maybe(isTrue),
    hiccups: maybe(isHiccups),
    ignored: maybe(isTrue),
    seesLitter: maybe(whole(1, config.minds.steps - 1)),
    sawLitter: maybe(isTrue),
    sawMouse: maybe(isTrue),
    slipped: maybe(isStep),
    stung: maybe(isTrue),
    sawRaccoon: maybe(isTrue),
    trevor: maybe(keyOf({ home: 0, gone: 0 })),
    wasCold: maybe(isTrue),
    heardDog: maybe(isTrue),
    dogWalked: maybe(isTrue),
    smelledSkunk: maybe(isTrue),
    lostWay: maybe(isTrue),
    strangerIn: maybe(isTrue),
    astray: maybe(
      recordOf<NonNullable<Guest["astray"]>>({
        room: isGuestRoom,
        looked: whole(0, config.numbers.looksSteps),
      }),
    ),
    wetSlippers: maybe(isTrue),
    inFoam: maybe(isTrue),
    wetBed: maybe(isTrue),
    sawGhost: maybe(isTrue),
    goodSeance: maybe(isTrue),
    snowed: maybe(isTrue),
    toddler: maybe(keyOf({ back: 0, late: 0 })),
    bar: maybe(
      where(
        recordOf<NonNullable<Guest["bar"]>>({
          day: isDay,
          most: whole(1, config.bar.most.to),
          had: maybe(whole(1, config.bar.most.to)),
          wants: maybe(keyOf<Drink>(config.bar.drinks)),
          since: maybe(isStep),
          until: maybe(isMinute),
        }),
        ({ wants, since, until }) =>
          (wants === undefined) === (since === undefined) &&
          (wants === undefined || until === undefined),
      ),
    ),
    drank: maybe(isTrue),
    bob: maybe(keyOf({ back: 0, lost: 0 })),
    cheese: maybe(
      recordOf<NonNullable<Guest["cheese"]>>({
        does: keyOf<NonNullable<Guest["cheese"]>["does"]>({
          ...{ goes: 0, eats: 0, stopped: 0, fed: 0 },
          ...{ ate: 0, billed: 0, settled: 0 },
        }),
        since: isStep,
        may: maybe(isTrue),
      }),
    ),
    accused: maybe(isTrue),
    gooseBit: maybe(keyOf({ first: 0, later: 0 })),
    ring: maybe(keyOf({ back: 0, lost: 0 })),
    smokedOut: maybe(keyOf({ inPajamas: 0, dressed: 0 })),
    bitten: maybe(
      recordOf<NonNullable<Guest["bitten"]>>({
        steps: isStep,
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
    foundInBed: maybe(isTrue),
    foundAsleep: maybe(
      where(
        listOf(isDay),
        (nights) =>
          nights.length > 0 &&
          nights.every((night, i) => i === 0 || night > nights[i - 1]),
      ),
    ),
    keepsakes: maybe(keyOf({ back: 0, lost: 0 })),
    tellsOfDoor: maybe(isTrue),
    helpedAt: maybe(isStep),
    newBed: maybe(
      recordOf<NonNullable<Guest["newBed"]>>({
        at: isStep,
        came: keyOf({ soon: 0, late: 0, never: 0 }),
      }),
    ),
    thief: maybe(isThief(config)),
    freedAt: maybe(isStep),
    mouseSteps: maybe(whole(0, MOUSE.mostSteps(config))),
    bat: maybe(
      recordOf<NonNullable<Guest["bat"]>>({
        steps: whole(0, BAT.mostSteps(config)),
        outAt: maybe(isStep),
      }),
    ),
    bellSteps: maybe(whole(1, Math.max(...config.stuckBell.annoysAfter))),
    through: maybe(isThrough),
  })
}

/** Whether a guest is where they can do what they do, and is as such guests are. */
const isLikelyIn = (world: World, config: Config) => {
  /** Asleep they get to anywhere but the street, as they follow whoever leads them. */
  const isWhereTheyWalk = (place: Place) => !isInStreet(world, place)
  /** In the room they do something in, or out in the hallway for a mouse. */
  const isWhereTheyStay = ({
    room,
    doing,
    place,
  }: Guest & { room: string }) => {
    if (findRoom(world, place) === room) return true
    if (isSleepwalking(doing)) return isWhereTheyWalk(place)
    if (!isOutForMouse(doing)) return false
    const { hallwayEntrance } = world.guestRooms[room]
    return findRoom(world, place) === roomAt(world, hallwayEntrance)
  }
  /** Who sits, or gets up from there, is in their seat. */
  const isWhereTheySit = (guest: Guest) => {
    const { plan } = guest
    const { kind, down } = seatWith(world, guest.seat) ?? {}
    // One stands at a spot, and never sits there.
    if (plan === "stand" && kind !== "spot") return false
    if (plan === "sit" && kind === "spot") return false
    if (plan !== "stand" && !isInSeat(guest)) return true
    return guest.place.x === down?.x && guest.place.y === down.y
  }
  /** Who has vanished is where that place is: see vanished.ts. */
  const isInHiding = ({ plan, room, place }: Guest, at: string) => {
    const beside = hidingPlaces(world, config).find(
      ({ id }) => id === at,
    )?.beside
    return (
      plan === "out" &&
      room !== null &&
      place.x === beside?.x &&
      place.y === beside.y
    )
  }
  /** Who goes into a room asleep, or lies there, has one to go to that isn't theirs. */
  const isOffToRight = ({ doing, room }: Guest) => {
    if (!isSleepwalking(doing)) return true
    const { sleepwalks, to } = doing
    if (to === undefined) return sleepwalks !== "in" && sleepwalks !== "lies"
    return Object.hasOwn(world.guestRooms, to) && to !== room
  }
  const isAtMachine = ({ x, y }: Place) =>
    x === world.coffee?.beside.x && y === world.coffee.beside.y
  /** Nobody is at a desk that there isn't, or on their way to it, or out but in the inn. */
  const isPossible = (guest: Guest) => {
    const { room, doing, place } = guest
    // Where they come back from
    const { wayOut } = world
    if (guest.hides) return isInHiding(guest, guest.hides.at)
    if (isOut(guest) && (place.x !== wayOut?.x || place.y !== wayOut.y))
      return false
    if (guest.plan === "atMachine") return isAtMachine(place)
    // Where that is goes by the broken bed: see together.ts.
    if (guest.plan === "takesBed")
      return doing === undefined || doing === "sleeping"
    if (isDownstairs(guest)) return isWhereTheySit(guest)
    if (room === null || doing === undefined) return true
    if (isSleepwalking(doing) && !isOffToRight(guest)) return false
    const does = beforeUpset(doing)
    const isForDesk =
      isAtDesk(guest) || (getsUp(does) ? does.then : does) === "toDesk"
    return (
      isWhereTheyStay({ ...guest, room }) &&
      !(isForDesk && wayToDesk(world, room) === null)
    )
  }
  /** Nobody is out for a mouse or a bat, or calms down, before it has frightened them. */
  const isFrightenedRight = ({ doing, mouseSteps, named, bat }: Guest) =>
    isPercy({ named }) ||
    mouseSteps !== undefined ||
    bat !== undefined ||
    !isInScene(doing) ||
    doing === "toDoor"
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
  /** Only who has a story of their own may have a look of their own. */
  const hasRightLook = ({ look, named }: Guest) => {
    const own = named && config.named[named].look
    if (own !== undefined) return look === own
    // Priscilla Oake is known by hers alone: see priscilla.ts.
    return look < config.arrivals.looks || look === config.keepsakes.look
  }
  /** They get less tired as they sleep, and only then. */
  const restsAsleep = (guest: Guest) =>
    guest.tired.isFalling === isAsleep(guest) &&
    (guest.abed || !isAsleep(guest))
  return (guest: Guest) =>
    isLikely(guest) &&
    hasRightLook(guest) &&
    restsAsleep(guest) &&
    hasOwnRates(guest) &&
    isFrightenedRight(guest) &&
    isSungRight(guest) &&
    guest.unanswered <= patienceOf(guest, config) &&
    guest.cameOn < guest.checksOut &&
    (guest.passed === undefined || isOnAWalk(guest)) &&
    isPossible(guest)
}

/** Whether data is a guest in this inn. */
export const guestIn = (world: World, config: Config): Is<Guest> =>
  where(fieldsOfGuest(world, config), isLikelyIn(world, config))
