import { perCourse } from "../recipes"
import { clockSpots } from "../alarmClocks"
import { leastApart } from "../arrivals"
import { CHOIR_LINES, isSingerId } from "../choir"
import { dayOf, MINUTES_PER_DAY } from "../clock"
import type { Config } from "../config"
import type { TellId } from "../hiring"
import { foamSpotsOf } from "../foam"
import { LATER_EVENTS } from "../laterEvents"
import { inRowBy } from "../envy"
import { stepsToFree } from "../stuckBell"
import { GOODS } from "../goods"
import { roomOfShoe } from "../shoe"
import { LINES_OF } from "../otherLobby"
import { KEEPSAKES } from "../keepsakes"
import type {
  Bookings,
  Bees,
  Choir,
  Singer,
  Bat,
  Dog,
  Bus,
  Chef,
  Cleaner,
  Rider,
  Feud,
  BrokenBed,
  Fighter,
  Foam,
  Goose,
  GooseReturns,
  StuckBell,
  LockedIn,
  GooseState,
  Egg,
  Hen,
  Arrivals,
  Call,
  GameState,
  Mouse,
  Raccoon,
  MouseState,
  Handyman,
  Maid,
  Nap,
  Power,
  Smoke,
  StormIn,
  Snowball,
  SnowFight,
  Phone,
  Fumes,
  Skunk,
  Friend,
  Party,
  Ring,
  Seance,
  Toddler,
  MothersBox,
  Bob,
  OtherLobby,
  Shoe,
  Priscilla,
  Troubles,
  AlarmClock,
  Clocks,
  Valuer,
  Finding,
  Inspection,
  Inspector,
  Visit,
  Wedding,
  Walker,
} from "../state"
import type { Mark } from "../oldKeys"
import { matsIn } from "../naps"
import { smokingStove } from "../smoke"
import { frontDoorOf } from "../visitor"
import { canWed } from "../weddingParty"
import { rainOn } from "../weather"
import { isWhereWasherGoes } from "../washer"
import { isInStreet, type World } from "../world"
import {
  type Is,
  type Fields,
  MOST_IN_LIST,
  MOST_STEPS,
  MOST_DAYS,
  recordOf,
  areOf,
  isWhole,
  listOf,
  setOf,
  maybe,
  orNull,
  where,
  whole,
  keyOf,
  isBoolean,
  isTrue,
  isId,
  isStep,
  isMinute,
  isRandom,
  isDay,
  isIn,
  idsOf,
} from "@/src/shared/sim/is"
import { isBeat } from "./stories"
import { placesIn, isShift, isSaid, isPerson, isWant } from "./places"

/** What is checked of all who come and go but guests, and of what goes wrong. */
export const eventsIn = (
  world: World,
  config: Config,
): Pick<
  Fields<GameState>,
  | (
      | "mice"
      | ("goose" | "grudge" | "gooseReturns")
      | "trevor"
      | "hen"
      | "bees"
      | "raccoon"
      | "bat"
      | "dog"
      | "skunk"
      | "fumes"
      | "power"
      | "smoke"
      | "wind"
      | "visit"
      | "arrivals"
      | "phone"
      | "maid"
    )
  | (
      | "handyman"
      | "cleaners"
      | "chef"
      | ("troubles" | "bookings")
      | "clocks"
      | "bell"
      | "choir"
      | ("valuer" | "valued")
      | "inspector"
      | "inspections"
      | "lockedIn"
      | ("singersGo" | "batComesBy" | "dogComesOn")
      | "feud"
      | "feudWaits"
      | "bus"
      | "nap"
      | "party"
      | "partyWaits"
      | "wedding"
      | "ring"
      | "foam"
      | "walker"
    )
  | ("stormIn" | "seance" | "seanceBy" | "lightsBackAt")
  | ("snowFight" | "toddler" | "toddlerWaits" | "brokenBed" | "bedWaits")
  | "roused"
  | (
      | "thiefWaits"
      | "shoe"
      | "mother"
      | "otherLobby"
      | "strayBob"
      | "bobWrites"
      | "priscilla"
      | "priscillaWaits"
    )
> => {
  const { isPlace, isWay, isThrough, isGuestRoom } = placesIn(world)
  const isMouseOf = ({
    sits,
    breath,
  }: Pick<Config["mouse"], "sits" | "breath">) =>
    recordOf<Mouse>({
      place: isPlace,
      random: isRandom,
      way: maybe(isWay),
      flees: maybe(isTrue),
      nested: maybe(isTrue),
      sits: whole(0, Math.max(sits.to, breath.to)),
    })
  const isMouse = isMouseOf(config.mouse)
  const isMouseState: Is<MouseState> = (data): data is MouseState =>
    data === "notYet" || data === "nesting" || data === "gone" || isMouse(data)

  const { sits: henSits, breath: henBreath } = config.hen.moves
  const isHen = where(
    recordOf<Hen>({
      bird: maybe(
        recordOf<NonNullable<Hen["bird"]>>({
          place: isPlace,
          random: isRandom,
          way: maybe(isWay),
          flees: maybe(isTrue),
          sits: whole(0, Math.max(henSits.to, henBreath.to)),
          lays: isMinute,
          goesHome: maybe(isTrue),
        }),
      ),
      laid: whole(0, MOST_IN_LIST),
      eggs: listOf(recordOf<Egg>({ id: isId, place: isPlace })),
    }),
    ({ eggs }) => idsOf(eggs).size === eggs.length,
  )
  const isBees = recordOf<Bees>({
    place: isPlace,
    random: isRandom,
    rests: whole(0, config.bees.rests.to),
    way: maybe(isWay),
    smells: maybe(isTrue),
    leaves: maybe(isTrue),
  })
  const { moves, holds, digSteps, openSteps } = config.raccoon
  const isRaccoon = recordOf<Raccoon>({
    place: isPlace,
    random: isRandom,
    way: maybe(isWay),
    flees: maybe(isTrue),
    sits: whole(
      0,
      Math.max(moves.sits.to, moves.breath.to, digSteps, openSteps),
    ),
    loot: whole(0, holds),
    does: maybe(keyOf({ digs: 0, opens: 0 })),
    leaves: maybe(isTrue),
  })

  const isTrevor: Is<NonNullable<GameState["trevor"]>> = (
    data,
  ): data is NonNullable<GameState["trevor"]> =>
    data === "home" || data === "gone" || isMouse(data)

  const isBat = recordOf<Bat>({
    flies: isMouseOf(config.bat.wings),
    until: isMinute,
    dark: setOf(keyOf(world.rooms)),
    seenBy: setOf(isId),
  })

  const isGooseLoose = recordOf<Goose>({
    place: isPlace,
    does: keyOf<Goose["does"]>({
      ...{ storms: 0, honks: 0, stalks: 0, hisses: 0, charges: 0, skids: 0 },
      ...{ gloats: 0, bangs: 0, struts: 0, leaves: 0 },
    }),
    since: isStep,
    after: maybe(isPerson),
    last: maybe(isPerson),
    to: maybe(isPlace),
    way: maybe(isWay),
    door: maybe(isId),
  })
  const isBackSince = where(
    recordOf<Exclude<GooseReturns, string>>({
      openSince: maybe(isStep),
      inSince: maybe(isStep),
    }),
    // One of the two, or else it only waits
    ({ openSince, inSince }) =>
      (openSince === undefined) !== (inSince === undefined),
  )
  const isGooseReturns: Is<GooseReturns> = (data): data is GooseReturns =>
    data === "waits" || isBackSince(data)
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

  const { paws, pawsEvery, speed } = config.dog
  const isDog = where(
    recordOf<Dog>({
      place: isPlace,
      owner: isId,
      random: isRandom,
      does: keyOf<Dog["does"]>({
        ...{ heels: 0, homes: 0, rests: 0, roams: 0, naps: 0 },
        ...{ led: 0, leaves: 0 },
      }),
      until: maybe(isMinute),
      room: maybe(keyOf(world.guestRooms)),
      leader: maybe(isId),
      out: maybe(whole(1, MOST_STEPS)),
      content: maybe(isMinute),
      way: maybe(isWay),
      barks: maybe(recordOf({ door: isId, since: isStep })),
      paws: maybe(whole(1, Math.max(paws.dry, paws.wet))),
      sinceMud: whole(0, pawsEvery * config.unitsPerTile + speed),
    }),
    ({ does, barks, leader, room }) =>
      frontDoorOf(world) !== undefined &&
      (does === "led") === (leader !== undefined) &&
      (does !== "naps" || room !== undefined) &&
      (barks === undefined || doorIds.has(barks.door)),
  )

  const isSkunk = where(
    recordOf<Skunk>({
      place: isPlace,
      does: keyOf<Skunk["does"]>({
        ...{ comes: 0, sits: 0, follows: 0, warns: 0, sprays: 0, leaves: 0 },
        enters: 0,
      }),
      since: isStep,
      way: maybe(isWay),
      sprayed: maybe(isStep),
    }),
    () => frontDoorOf(world) !== undefined,
  )

  const { enough, pockets, fighters } = config.snow
  const isFighter = recordOf<Fighter>({
    id: isId,
    look: whole(1, config.arrivals.looks - 1),
    place: isPlace,
    way: maybe(isWay),
    next: isStep,
    left: whole(0, pockets),
    hits: whole(0, enough),
    goesHome: maybe(isTrue),
    opened: maybe(isTrue),
  })
  const isSnowball = where(
    recordOf<Snowball>({
      by: isId,
      at: maybe(isId),
      from: isPlace,
      to: isPlace,
      since: isStep,
      lands: isStep,
    }),
    ({ since, lands }) => lands > since,
  )
  const isSnowFight = where(
    recordOf<SnowFight>({
      since: isStep,
      random: isRandom,
      fighters: listOf(isFighter),
      balls: listOf(isSnowball),
    }),
    (fight) =>
      fight.fighters.length <= fighters &&
      idsOf(fight.fighters).size === fight.fighters.length &&
      frontDoorOf(world) !== undefined,
  )

  const isPowerCut = recordOf<Extract<Power, { out: number }>>({
    out: isStep,
    work: whole(0, config.power.workSteps - 1),
    byHand: maybe(isTrue),
    noFuel: maybe(isTrue),
  })
  const isPowerBack = recordOf<Extract<Power, { back: number }>>({
    back: isStep,
  })
  const isPower: Is<Power> = (data): data is Power =>
    isPowerCut(data) || isPowerBack(data)
  const { most: mostSmoke, clears } = config.smoke
  /** It comes from the lobby's stove, so not to an inn without one. */
  const isSmoke = where(
    recordOf<Smoke>({
      since: isStep,
      thick: whole(0, mostSmoke),
      work: maybe(whole(0, clears - 1)),
    }),
    () => smokingStove(world) !== undefined,
  )
  const isWind = recordOf<NonNullable<GameState["wind"]>>({
    blows: whole(0, MOST_STEPS + config.firstDay.gustSteps),
    again: maybe(whole(0, MOST_STEPS + config.firstDay.gustSteps)),
    over: maybe(isStep),
  })
  const isTold = recordOf<Extract<Visit, { told: number }>>({
    told: isStep,
  })
  const isServed = recordOf<Extract<Visit, { served: number }>>({
    served: isStep,
    alone: maybe(isTrue),
  })
  const isVisit: Is<Visit> = (data): data is Visit =>
    isTold(data) || isServed(data)
  const isCall = where(
    recordOf<Call>({
      at: isMinute,
      by: maybe(isId),
      what: maybe(isWant),
      missed: maybe(whole(1, config.phone.tries - 1)),
      envies: maybe(isGuestRoom),
    }),
    ({ by, what, missed, envies }) =>
      by === undefined
        ? [what, missed, envies].every((each) => each === undefined)
        : what !== undefined,
  )
  const isPhone = where(
    recordOf<Phone>({
      random: isRandom,
      day: whole(-1, MOST_DAYS),
      calls: listOf(isCall),
      last: maybe(isWant),
      rings: maybe(recordOf({ by: isId, since: isStep })),
      news: maybe(
        where(listOf(isMinute), ({ length }) => length <= config.pace.most),
      ),
    }),
    ({ calls }) => world.phone !== undefined || calls.length === 0,
  )

  const { prints, printEvery, rests } = config.toddler
  /** They never get out on the street, and somebody has their hand only if they are held. */
  const isToddler = where(
    recordOf<Toddler>({
      place: isPlace,
      home: keyOf(world.guestRooms),
      does: keyOf<Toddler["does"]>({
        runs: 0,
        giggles: 0,
        held: 0,
        goesHome: 0,
      }),
      random: isRandom,
      since: isStep,
      rests: whole(0, rests.to),
      prints: whole(0, prints),
      far: whole(0, printEvery * config.unitsPerTile),
      way: maybe(isWay),
      by: maybe(isId),
      brought: maybe(isTrue),
    }),
    ({ place, does, by, brought }) =>
      !isInStreet(world, place) &&
      (does === "held") === (by !== undefined) &&
      (brought === undefined || does === "goesHome"),
  )

  /** Each comes at a time at which one does, one after another, and no more than ever do. */
  const isArrivals = ({ day, came, due, met }: Arrivals) => {
    const { onFirst, later, ...first } = config.arrivals
    const rooms = Object.keys(world.guestRooms).length
    const most = day > 0 ? rooms + later.extra.to - 1 : onFirst - came
    // On the first day they may have been held back: see firstDay.ts.
    const { comes, apart } =
      day > 0
        ? later
        : { ...first, comes: { ...first.comes, to: config.firstDay.quiet } }
    // By how many could have come, as some of them may be here by now
    const gap = day > 0 ? leastApart(most, { comes, apart }) : apart
    return (
      due.length <= Math.max(0, most) &&
      (met === undefined || met.length > 0) &&
      (day > 0 || came <= onFirst) &&
      due.every((at) => isIn(comes, at - day * MINUTES_PER_DAY)) &&
      due.every((at, i) => i === 0 || at - due[i - 1] >= gap)
    )
  }

  const isSinger = where(
    recordOf<Singer>({
      id: isId,
      place: isPlace,
      look: whole(0, config.arrivals.looks - 1),
      way: maybe(isWay),
      out: maybe(isTrue),
      after: maybe(isId),
      quiet: maybe(isStep),
    }),
    ({ id }) => isSingerId(id, config),
  )
  const isChoir = where(
    recordOf<Choir>({
      random: isRandom,
      since: isStep,
      singers: listOf(isSinger),
      says: maybe(isSaid),
      woke: whole(0, MOST_IN_LIST),
      ends: maybe(isStep),
    }),
    ({ singers, says }) =>
      frontDoorOf(world) !== undefined &&
      singers.length > 0 &&
      idsOf(singers).size === singers.length &&
      (says === undefined || CHOIR_LINES.some((line) => line === says.line)),
  )

  const isNap = where(
    recordOf<Nap>({
      random: isRandom,
      since: isStep,
      awake: listOf(
        recordOf<Nap["awake"][number]>({
          who: whole(0, matsIn(world, config).length - 1),
          since: isStep,
          by: keyOf({ ...config.naps.wakes, tread: true }),
        }),
      ),
      leaves: maybe(isStep),
    }),
    ({ awake }) => new Set(awake.map(({ who }) => who)).size === awake.length,
  )

  const isEvent = keyOf(
    Object.fromEntries(LATER_EVENTS.map(({ id }) => [id, true])),
  )
  /** Each in a row goes back to one with which it began, and none is too long. */
  const isEnvy = where(
    areOf(new Set(Object.keys(world.guestRooms)), orNull(isGuestRoom)),
    (rooms) =>
      Object.entries(rooms).every(
        ([room, envied]) =>
          (envied === null || Object.hasOwn(rooms, envied)) &&
          inRowBy(rooms, room) <= config.troubles.envy.inRow,
      ),
  )
  /** All that is drawn for a day is on it, and what comes in something else is after that. */
  const isTroubles = where(
    recordOf<Troubles>({
      random: isRandom,
      day: whole(-1, MOST_DAYS),
      due: listOf(
        recordOf({
          id: (id): id is string => isEvent(id) || isBeat(id),
          at: isMinute,
        }),
      ),
      seen: setOf(isEvent),
      envy: maybe(isEnvy),
      hiccupsAt: maybe(isMinute),
      named: maybe(
        where(setOf(keyOf(config.named)), ({ length }) => length > 0),
      ),
      wontLeave: maybe(isTrue),
      taxiAt: maybe(isMinute),
      soundUntil: maybe(isWhole),
      clogged: maybe(
        areOf(
          new Set(Object.keys(world.guestRooms)),
          whole(0, config.toilet.workSteps - 1),
        ),
      ),
      reservation: maybe(
        recordOf<NonNullable<Troubles["reservation"]>>({
          ...{ room: isGuestRoom, sold: maybe(isTrue) },
        }),
      ),
      bookedAt: maybe(isMinute),
      hurry: maybe(isTrue),
      stuckAt: maybe(isMinute),
    }),
    ({ day, due, hiccupsAt, bookedAt, stuckAt }) => {
      const timeOfDue = (id: string) => due.find((each) => each.id === id)?.at
      return (
        idsOf(due).size === due.length &&
        due.every(({ id, at }) => {
          const comes = LATER_EVENTS.find((each) => each.id === id)?.comes
          if (!comes) return true
          if ("inRain" in comes) {
            const rain = rainOn(day, config)
            return rain !== undefined && at >= rain.from && at < rain.over
          }
          return !("in" in comes) || at >= (timeOfDue(comes.in) ?? Infinity)
        }) &&
        due.every(({ at }) => dayOf(at, config) === day) &&
        (hiccupsAt === undefined || dayOf(hiccupsAt, config) === day) &&
        [bookedAt, stuckAt].every(
          (at) => at === undefined || dayOf(at, config) === day,
        )
      )
    },
  )
  const isCaller = keyOf(config.bookings.callers)
  const isBookings = recordOf<Bookings>({
    random: isRandom,
    day: whole(-1, MOST_DAYS),
    call: maybe(
      recordOf<NonNullable<Bookings["call"]>>({
        ...{ at: isMinute, who: isCaller, room: maybe(isGuestRoom) },
      }),
    ),
    kept: maybe(
      recordOf<NonNullable<Bookings["kept"]>>({
        ...{ at: isMinute, who: isCaller, room: maybe(isGuestRoom) },
        guest: maybe(isId),
      }),
    ),
  })

  const { hours } = config.troubles.alarms
  const isClocks = where(
    recordOf<Clocks>({
      by: isId,
      room: keyOf(world.guestRooms),
      day: whole(0, MOST_DAYS),
      all: listOf(
        where(
          recordOf<AlarmClock>({
            at: isMinute,
            rings: maybe(isStep),
            off: maybe(isTrue),
          }),
          ({ rings, off }) => rings === undefined || off === undefined,
        ),
      ),
      hasLeft: maybe(isTrue),
    }),
    ({ all, room }) =>
      all.length === hours.length &&
      all.length === clockSpots(world, room, config).length,
  )

  const { fines, looksSteps, writesSteps, mostFine, stalls } = config.inspector
  const isInspector = recordOf<Inspector>({
    place: isPlace,
    through: maybe(isThrough),
    seen: setOf(keyOf(world.rooms)),
    isFromBank: maybe(isTrue),
    looks: maybe(whole(1, looksSteps - 1)),
    noted: setOf(isId),
    writes: maybe(whole(1, writesSteps)),
    stalled: maybe(
      where(
        recordOf<NonNullable<Inspector["stalled"]>>({
          by: keyOf(stalls),
          left: whole(1, MOST_STEPS),
        }),
        ({ by, left }) => left <= stalls[by].steps,
      ),
    ),
    stalls: maybe(
      recordOf<NonNullable<Inspector["stalls"]>>({
        chat: maybe(whole(1, stalls.chat.times)),
        coffee: maybe(whole(1, stalls.coffee.times)),
      }),
    ),
    says: maybe(isSaid),
  })
  const isInspection = recordOf<Inspection>({
    day: whole(0, MOST_DAYS),
    at: isStep,
    found: areOf<number>(
      new Set(Object.keys(fines) as Finding[]),
      whole(1, MOST_IN_LIST),
    ),
    fine: whole(0, mostFine),
  })

  const isLockedIn = recordOf<LockedIn>({
    guest: isId,
    door: isId,
    since: isStep,
    mark: keyOf<Mark>({ moon: 0, star: 0, heart: 0, clover: 0 }),
    jams: maybe(isStep),
  })

  const { closeAt, coldAt } = config.troubles.notSpeaking
  const isPair: Is<Feud["pair"]> = (data): data is Feud["pair"] =>
    setOf(isId)(data) && data.length === 2
  const isFeud = recordOf<Feud>({
    pair: isPair,
    until: isMinute,
    warmth: whole(coldAt, closeAt),
    message: whole(0, MOST_STEPS),
    carried: maybe(isTrue),
  })

  const isRider = where(
    recordOf<Rider>({
      id: isId,
      look: whole(1, config.arrivals.looks - 1),
      place: isPlace,
      through: maybe(isThrough),
      does: keyOf<Rider["does"]>({
        ...{ waits: 0, goes: 0, inside: 0, strays: 0, leaves: 0 },
      }),
      since: isStep,
      room: maybe(keyOf(world.guestRooms)),
      says: maybe(isSaid),
    }),
    // Who goes to a room, or is in it, knows which.
    ({ does, room }) =>
      (room === undefined) === (does === "waits" || does === "leaves"),
  )
  const isBus = where(
    recordOf<Bus>({
      random: isRandom,
      came: isMinute,
      riders: where(
        listOf(isRider),
        (riders) => idsOf(riders).size === riders.length,
      ),
      blocked: areOf(
        new Set(Object.keys(world.guestRooms)),
        whole(0, config.toilet.workSteps - 1),
      ),
    }),
    () => world.wayOut !== undefined,
  )

  const { friends: most, stalls: held } = config.surpriseParty
  const isFriend = recordOf<Friend>({
    id: isId,
    look: whole(0, config.arrivals.looks - 1),
    place: isPlace,
    through: maybe(isThrough),
    spot: maybe(
      keyOf(Object.fromEntries(world.seats.map(({ id }) => [id, 0]))),
    ),
    hid: maybe(isStep),
    up: maybe(isTrue),
    says: maybe(isSaid),
  })
  const isParty = where(
    recordOf<Party>({
      guest: isId,
      since: isStep,
      told: maybe(isStep),
      friends: listOf(isFriend),
      comes: maybe(isTrue),
      held: maybe(recordOf({ since: isStep, times: whole(1, held.most) })),
      ends: maybe(
        recordOf<NonNullable<Party["ends"]>>({
          at: isStep,
          went: keyOf({ well: 0, badly: 0, off: 0 }),
        }),
      ),
    }),
    // They come from the street, and go back there.
    ({ friends }) =>
      world.wayOut !== undefined &&
      friends.length > 0 &&
      friends.length <= most &&
      idsOf(friends).size === friends.length &&
      // Only where they were told to hide are they down, or up again.
      friends.every(
        ({ spot, hid, up }) =>
          (spot !== undefined || (hid === undefined && !up)) &&
          !(hid !== undefined && up),
      ),
  )

  const isShown = recordOf<NonNullable<Wedding["seats"][number]>>({
    seat: keyOf(Object.fromEntries(world.seats.map(({ id }) => [id, 0]))),
    since: isStep,
  })
  const isWedding = where(
    recordOf<Wedding>({
      booked: isStep,
      hour: isMinute,
      of: maybe(keyOf({ ostranders: 0 })),
      seats: listOf(orNull(isShown)),
      ringBy: maybe(isId),
      over: maybe(
        recordOf<NonNullable<Wedding["over"]>>({
          how: keyOf({ wed: 0, notReady: 0, ruined: 0 }),
          since: isStep,
        }),
      ),
    }),
    ({ seats }) => seats.length === config.wedding.guests && canWed(world),
  )

  const isRing = recordOf<Ring>({
    by: isId,
    since: isStep,
    work: whole(0, config.ring.workSteps - 1),
    up: maybe(isStep),
  })

  const isFoam = where(
    recordOf<Foam>({
      since: isStep,
      stopped: maybe(isStep),
      work: maybe(whole(1, config.foam.stopSteps - 1)),
      spots: areOf(
        idsOf(foamSpotsOf(world)),
        whole(0, config.foam.mopSteps - 1),
      ),
    }),
    ({ since, stopped, work }) =>
      stopped === undefined || (stopped >= since && work === undefined),
  )

  const isWalker = where(
    recordOf<Walker>({
      place: isPlace,
      random: isRandom,
      began: isStep,
      does: keyOf<Walker["does"]>({
        ...{ shakes: 0, walks: 0, bangs: 0, shies: 0 },
        ...{ held: 0, slips: 0, off: 0 },
      }),
      since: isStep,
      way: maybe(isWay),
      door: maybe(keyOf(world.guestRooms)),
      until: maybe(whole(0, MOST_STEPS + config.washer.holds.to)),
      work: maybe(whole(1, config.washer.plugSteps - 1)),
      by: maybe(isId),
    }),
    // It never gets into any other room.
    ({ place }) => isWhereWasherGoes(world, place),
  )

  const isStormIn = where(
    recordOf<StormIn>({
      ...{ random: isRandom, from: isMinute, until: isMinute },
      due: listOf(isMinute),
    }),
    ({ from, until, due }) =>
      from < until &&
      due.length < config.stormIn.shelter.to &&
      [until, ...due].every((at) => dayOf(at, config) === dayOf(from, config)),
  )

  /** The fuses work loose in it, so it isn't held in an inn without any. */
  const isSeance = where(
    recordOf<Seance>({
      random: isRandom,
      since: isStep,
      until: isMinute,
      circle: listOf(recordOf({ guest: isId, seat: isId })),
      next: whole(0, MOST_STEPS + config.troubles.seance.fuses.first),
      loose: maybe(
        recordOf({
          since: isStep,
          work: whole(0, config.troubles.seance.fuses.workSteps - 1),
        }),
      ),
      teeth: recordOf<Seance["teeth"]>({ at: isPlace, by: maybe(isId) }),
      shownTo: maybe(isId),
    }),
    ({ circle }) => world.fuseBox !== undefined && circle.length > 0,
  )

  const isBrokenBed = where(
    recordOf<BrokenBed>({
      ...{ guest: isId, room: keyOf(world.guestRooms), since: isStep },
      ...{ spare: isPlace, heldBy: setOf(isId) },
      ...{ takes: maybe(isTrue), goesHome: maybe(isTrue) },
    }),
    ({ heldBy, takes, goesHome }) =>
      heldBy.length <= (takes ? 0 : 2) && (takes || !goesHome) === true,
  )

  /** It is still to be told of, or has been. */
  const isShoe = where(
    recordOf<Shoe>({
      id: isId,
      look: whole(0, config.arrivals.looks - 1),
      ringsAt: maybe(isMinute),
      missed: maybe(whole(1, config.shoe.tries - 1)),
      told: maybe(isStep),
      asked: maybe(isTrue),
      left: maybe(isStep),
      says: maybe(isSaid),
    }),
    ({ id, ringsAt, missed, told, asked, left, says }) =>
      roomOfShoe(world, id) !== undefined &&
      (told === undefined
        ? ringsAt !== undefined && !(asked ?? left ?? says)
        : ringsAt === undefined && missed === undefined),
  )

  /** It is still to be left, told of, or fetched. */
  const isMother = where(
    recordOf<MothersBox>({
      waits: maybe(isMinute),
      look: maybe(whole(0, config.arrivals.looks - 1)),
      ringsAt: maybe(isMinute),
      missed: maybe(whole(1, config.mother.tries - 1)),
      told: maybe(isStep),
      cold: maybe(whole(1, config.mother.mindsAfter)),
      asked: maybe(isTrue),
      left: maybe(isStep),
      says: maybe(isSaid),
    }),
    ({ waits, look, ringsAt, missed, told, cold, asked, left, says }) =>
      waits !== undefined
        ? (look ?? ringsAt ?? missed ?? told) === undefined &&
          (cold ?? asked ?? left ?? says) === undefined
        : look !== undefined &&
          (told === undefined
            ? ringsAt !== undefined &&
              (cold ?? asked ?? left ?? says) === undefined
            : ringsAt === undefined && missed === undefined),
  )

  const { waits, waitsLonger, again } = config.otherLobby
  const mostLost = Math.ceil((waits + waitsLonger) / again)
  /** One waits until the other is found and has come, or until they have had enough. */
  const isOtherLobby = where(
    recordOf<OtherLobby>({
      inn: keyOf(LINES_OF),
      looks: listOf(whole(0, config.arrivals.looks - 1)),
      since: isStep,
      ringsAt: maybe(isMinute),
      missed: maybe(whole(1, config.otherLobby.tries - 1)),
      lost: maybe(whole(1, mostLost)),
      asked: maybe(isTrue),
      found: maybe(isStep),
      met: maybe(isStep),
      left: maybe(isStep),
      says: maybe(isSaid),
    }),
    ({ looks, ringsAt, missed, found, met, left }) =>
      looks.length === 2 &&
      (ringsAt !== undefined || missed === undefined) &&
      ((found ?? left) === undefined || ringsAt === undefined) &&
      (found === undefined || left === undefined) &&
      (met === undefined || found !== undefined),
  )

  /** He is off to a room only while he goes there, knocks or goes in, and led only by who has him along. */
  const isBob = where(
    recordOf<Bob>({
      look: whole(0, config.arrivals.looks - 1),
      wife: isId,
      place: isPlace,
      through: maybe(isThrough),
      does: keyOf<Bob["does"]>({
        ...{ waits: 0, goes: 0, knocks: 0, follows: 0 },
        ...{ lies: 0, goesIn: 0, leaves: 0 },
      }),
      since: isStep,
      to: maybe(keyOf(world.guestRooms)),
      tried: setOf(keyOf(world.guestRooms)),
      by: maybe(isId),
      ringsAt: maybe(isMinute),
      missed: maybe(whole(1, config.bob.calls.tries - 1)),
      says: maybe(isSaid),
    }),
    ({ does, to, by, ringsAt, missed }) =>
      ["goes", "knocks", "goesIn"].includes(does) === (to !== undefined) &&
      (by === undefined
        ? does !== "follows"
        : does === "follows" || does === "knocks") &&
      (ringsAt !== undefined || missed === undefined),
  )

  const isPriscilla = recordOf<Priscilla>({
    guest: isId,
    since: isMinute,
    lays: maybe(whole(0, KEEPSAKES.length - 1)),
    took: where(setOf(isId), ({ length }) => length <= config.keepsakes.takers),
    wants: maybe(isTrue),
    asked: maybe(isTrue),
  })

  const isSmoking: Is<"onWay" | number> = (data) =>
    data === "onWay" || isMinute(data)
  const isMaid = where(
    recordOf<Maid>({
      random: isRandom,
      day: whole(-1, MOST_DAYS),
      shift: maybe(where(isShift, ({ from, until }) => from < until)),
      tells: maybe(
        where(
          setOf(keyOf<TellId>({ ...config.maid.extras, lyle: 0 })),
          ({ length }) => length > 0,
        ),
      ),
      here: maybe(
        recordOf<NonNullable<Maid["here"]>>({
          place: isPlace,
          through: maybe(isThrough),
          room: maybe(keyOf(world.guestRooms)),
          busy: maybe(recordOf({ id: isId, steps: whole(1, MOST_STEPS) })),
          smokes: maybe(isSmoking),
          coffee: maybe(recordOf({ had: isBoolean, until: isMinute })),
          says: maybe(isSaid),
        }),
      ),
    }),
    // She is only there on a day on which she comes.
    ({ here, shift }) => here === undefined || shift !== undefined,
  )

  const isHandyman = recordOf<Handyman>({
    hired: listOf(isDay),
    random: isRandom,
    day: isDay,
    unpaid: maybe(listOf(isDay)),
    raised: maybe(isDay),
    turnsUp: maybe(keyOf({ late: 0, never: 0 })),
    shift: maybe(where(isShift, ({ from, until }) => from < until)),
    here: maybe(
      recordOf<NonNullable<Handyman["here"]>>({
        place: isPlace,
        through: maybe(isThrough),
        busy: maybe(recordOf({ id: isId, steps: whole(0, MOST_STEPS) })),
        pause: maybe(isMinute),
        says: maybe(isSaid),
      }),
    ),
  })

  const isCleaner = recordOf<Cleaner>({
    hired: listOf(isDay),
    here: maybe(
      recordOf<NonNullable<Cleaner["here"]>>({
        place: isPlace,
        through: maybe(isThrough),
        room: maybe(keyOf(world.guestRooms)),
        busy: maybe(recordOf({ id: isId, steps: whole(0, MOST_STEPS) })),
        says: maybe(isSaid),
      }),
    ),
  })

  const isChef = recordOf<Chef>({
    hired: listOf(isDay),
    wentOn: maybe(isDay),
    here: maybe(
      recordOf<NonNullable<Chef["here"]>>({
        place: isPlace,
        through: maybe(isThrough),
        busy: maybe(recordOf({ id: isId, steps: whole(0, MOST_STEPS) })),
        sits: maybe(isTrue),
        cooks: maybe(recordOf(perCourse(() => maybe(isStep)))),
        coffee: maybe(whole(0, config.chef.coffeeSteps)),
        says: maybe(isSaid),
      }),
    ),
  })

  const isValuer = recordOf<Valuer>({
    day: whole(0, MOST_DAYS),
    left: maybe(isTrue),
    here: maybe(
      recordOf<NonNullable<Valuer["here"]>>({
        place: isPlace,
        through: maybe(isThrough),
        stop: whole(0, GOODS.length),
        began: maybe(isStep),
        looks: maybe(whole(1, config.valuer.stopSteps)),
        shown: maybe(
          recordOf({
            by: isId,
            left: whole(0, config.valuer.shownSteps),
          }),
        ),
        toured: maybe(isTrue),
        leaves: maybe(isTrue),
        says: maybe(isSaid),
      }),
    ),
  })
  /** By the day, each once. */
  const isValued: Is<NonNullable<GameState["valued"]>> = (
    data,
  ): data is NonNullable<GameState["valued"]> =>
    typeof data === "object" &&
    data !== null &&
    Object.entries(data).every(
      ([day, ids]) =>
        /^(0|[1-9]\d{0,8})$/.test(day) &&
        setOf(keyOf(Object.fromEntries(GOODS.map(({ id }) => [id, 0]))))(ids),
    )

  return {
    mice: where(
      areOf(new Set(Object.keys(world.guestRooms)), isMouseState),
      // One may have come for the rubbish in any other room: see rubbishMouse.ts.
      (mice) =>
        Object.entries(world.guestRooms).every(
          ([room, { mouse }]) => !mouse || Object.hasOwn(mice, room),
        ),
    ),
    trevor: maybe(isTrevor),
    goose: isGoose,
    grudge: orNull(isPerson),
    gooseReturns: orNull(isGooseReturns),
    hen: maybe(isHen),
    bees: maybe(isBees),
    raccoon: maybe(isRaccoon),
    skunk: maybe(isSkunk),
    fumes: maybe(
      recordOf<Fumes>({
        room: keyOf(world.rooms),
        left: whole(1, config.skunk.fumesSteps),
      }),
    ),
    snowFight: maybe(isSnowFight),
    toddler: maybe(isToddler),
    toddlerWaits: maybe(isMinute),
    power: orNull(isPower),
    smoke: orNull(isSmoke),
    wind: orNull(isWind),
    visit: orNull(isVisit),
    arrivals: where(
      recordOf<Arrivals>({
        day: whole(0, MOST_DAYS),
        came: whole(0, MOST_IN_LIST),
        due: listOf(isMinute),
        reviewer: maybe(isTrue),
        met: maybe(setOf(keyOf(config.named))),
      }),
      isArrivals,
    ),
    troubles: isTroubles,
    clocks: orNull(isClocks),
    bell: orNull(
      recordOf<StuckBell>({
        since: isStep,
        work: maybe(whole(1, stepsToFree(config) - 1)),
      }),
    ),
    choir: maybe(isChoir),
    valuer: maybe(isValuer),
    valued: maybe(isValued),
    singersGo: maybe(isMinute),
    batComesBy: maybe(isMinute),
    dogComesOn: maybe(whole(0, MOST_DAYS)),
    dog: maybe(isDog),
    bat: orNull(isBat),
    lockedIn: orNull(isLockedIn),
    feud: orNull(isFeud),
    feudWaits: orNull(isMinute),
    bus: orNull(isBus),
    nap: orNull(isNap),
    party: orNull(isParty),
    partyWaits: orNull(isMinute),
    wedding: orNull(isWedding),
    ring: orNull(
      (data): data is Ring | "toLose" => data === "toLose" || isRing(data),
    ),
    foam: orNull(isFoam),
    walker: maybe(isWalker),
    stormIn: orNull(isStormIn),
    ...{ seance: maybe(isSeance), seanceBy: maybe(isMinute) },
    lightsBackAt: maybe(isMinute),
    brokenBed: orNull(isBrokenBed),
    bedWaits: maybe(isMinute),
    roused: maybe(isMinute),
    thiefWaits: maybe(isMinute),
    shoe: orNull(isShoe),
    mother: maybe(isMother),
    otherLobby: maybe(isOtherLobby),
    strayBob: maybe(isBob),
    bobWrites: maybe(isMinute),
    priscilla: maybe(isPriscilla),
    priscillaWaits: maybe(isMinute),
    phone: isPhone,
    bookings: isBookings,
    maid: isMaid,
    handyman: maybe(
      where(
        isHandyman,
        ({ here, shift, turnsUp }) =>
          (here === undefined || shift !== undefined) &&
          (shift === undefined || turnsUp !== "never"),
      ),
    ),
    cleaners: maybe(areOf(new Set(Object.keys(config.cleaners)), isCleaner)),
    chef: maybe(isChef),
    inspector: orNull(isInspector),
    inspections: listOf(isInspection),
  }
}
