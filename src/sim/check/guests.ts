import { isPercy } from "../named"
import {
  beforeUpset,
  isAsleep,
  isAtDesk,
  isInSeat,
  isRising as getsUp,
  wayToDesk,
} from "../beds"
import { PROOFS } from "../claims"
import { MINUTES_PER_DAY, stepsIn } from "../clock"
import type { Config } from "../config"
import { DIALOGUE, type LineId } from "../dialogue"
import { ANSWERS, type Plumber } from "../plumberTalk"
import type { Claims } from "../guestState"
import type { Outburst } from "../intruding"
import type { Craving, Meter } from "../meters"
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
import type {
  Breakfast,
  Dish,
  Doing,
  Errand,
  Guest,
  Fleeing,
  Meal,
  Outing,
  Rising,
  Tipsy,
  Upset,
  Wish,
  Wrong,
} from "../state"
import { isDownstairs, type Reason } from "../stays"
import { hidingPlaces } from "../vanished"
import { findRoom, roomAt, type Place, type World } from "../world"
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
  ...{ goAsk: 0, ask: 0 },
  ...{ goOut: 0, out: 0, comeBack: 0, stuck: 0 },
  ...{ goSit: 0, sit: 0, goUp: 0, getCoffee: 0, atMachine: 0 },
  ...{ toPhone: 0, onPhone: 0 },
})

const isMeal = keyOf<Meal>({
  ...{ good: 0, burnt: 0, late: 0, cold: 0, none: 0 },
})
const WRONG: Readonly<Record<Wrong, 0>> = { bed: 0, floor: 0, both: 0 }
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
    ignored: 0,
    sawLitter: 0,
    sawCobwebs: 0,
    sawBrokenFloor: 0,
    doorLeftOpen: 0,
    wrongRoom: 0,
    strangerCameIn: 0,
    mouse: 0,
    mouseGoneAtOnce: 0,
    sawMouse: 0,
    sawRaccoon: 0,
    trevorHome: 0,
    trevorGone: 0,
    bat: 0,
    batOutAtOnce: 0,
    smelledSkunk: 0,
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
    likedLobby: 0,
    wasCold: 0,
    satIn: 0,
  },
})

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
  const isDoing: Is<Doing> = (data) =>
    isDoingSimply(data) || isUpset(data) || isRising(data) || isFleeing(data)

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
  return { isDoing, isTipsy, isDoorLeft }
}

const isHiccups = recordOf<Hiccups>({
  ...{ until: isMinute, water: maybe(isMinute), wary: maybe(isMinute) },
  seen: listOf(recordOf({ player: isId, at: isMinute })),
})

/** Whether data is the fields of a guest, whatever they say together. */
const fieldsOfGuest = (world: World, config: Config): Is<Guest> => {
  const { isPlace, isWay, isThrough, isGuestRoom } = placesIn(world)
  const { isDoing, isTipsy, isDoorLeft } = doingBy(config)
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
    hungover: maybe(isTrue),
    tipsy: maybe(isTipsy),
    abed: maybe(isTrue),
    alarm: maybe(isMinute),
    cameOn: whole(-MOST_DAYS, MOST_DAYS),
    checksOut: isDay,
    place: isPlace,
    plan: isPlan,
    doing: maybe(isDoing),
    seat: maybe(isId),
    busyUntil: maybe(isMinute),
    checkOutAt: maybe(isMinute),
    wontLeave: maybe(
      keyOf<NonNullable<Guest["wontLeave"]>>({
        ...{ digsIn: 0, holdsOut: 0 },
        ...{ coaxed: 0, paid: 0, carriedOut: 0, gaveIn: 0 },
      }),
    ),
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
      recordOf<Breakfast>({
        what: keyOf<Dish>({ toast: 0, eggs: 0, both: 0 }),
        by: isMinute,
      }),
    ),
    ate: maybe(
      recordOf<NonNullable<Guest["ate"]>>({
        costs: whole(0, MOST_MONEY),
        were: where(setOf(isMeal), ({ length }) => length > 0),
      }),
    ),
    promised: maybe(isWant),
    onCall: maybe(recordOf({ by: isId, what: isWant, since: isStep })),
    tells: maybe(recordOf({ by: isId, also: maybe(isWant) })),
    stuckLong: maybe(isTrue),
    letOutSoon: maybe(isTrue),
    lateWish: maybe(isTrue),
    leftOut: maybe(isTrue),
    missedTaxi: maybe(isTrue),
    hides: maybe(
      recordOf<NonNullable<Guest["hides"]>>({
        at: isId,
        until: isMinute,
        searched: maybe(setOf(isId)),
      }),
    ),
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
    kept: maybe(whole(1, stepsIn(config.keptWaitingMinutes, config) - 1)),
    says: maybe(isSaidOf),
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
    gooseBit: maybe(keyOf({ first: 0, later: 0 })),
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
    tellsOfDoor: maybe(isTrue),
    helpedAt: maybe(isStep),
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
    if (isDownstairs(guest)) return isWhereTheySit(guest)
    if (room === null || doing === undefined) return true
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
  /** Only who has a story of their own may have a look of their own, and is known by it. */
  const hasRightLook = ({ look, named }: Guest) => {
    const own = named && config.named[named].look
    return own === undefined ? look < config.arrivals.looks : look === own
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
