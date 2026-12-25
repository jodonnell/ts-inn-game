import { dayOf, MINUTES_PER_DAY } from "../clock"
import type { Config } from "../config"
import { foamSpotsOf } from "../foam"
import type { TellId } from "../hiring"
import { LATER_EVENTS } from "../laterEvents"
import { roomOfShoe } from "../shoe"
import { KEEPSAKES } from "../keepsakes"
import type {
  BrokenBed,
  Bookings,
  Fighter,
  Foam,
  Goose,
  GooseState,
  Arrivals,
  Call,
  GameState,
  Mouse,
  MouseState,
  Handyman,
  Maid,
  Power,
  Smoke,
  StormIn,
  Snowball,
  SnowFight,
  Phone,
  Ring,
  Seance,
  Toddler,
  Shoe,
  Priscilla,
  Troubles,
  Visit,
  Walker,
} from "../state"
import { smokingStove } from "../smoke"
import { frontDoorOf } from "../visitor"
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
  perId,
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
} from "./is"
import { placesIn, isShift, isSaid, isPerson, isWant } from "./places"

/** What is checked of all who come and go but guests, and of what goes wrong. */
export const eventsIn = (
  world: World,
  config: Config,
): Pick<
  Fields<GameState>,
  | (
      | "mice"
      | "goose"
      | "power"
      | "smoke"
      | "wind"
      | "visit"
      | "arrivals"
      | "phone"
      | "maid"
    )
  | ("handyman" | "troubles" | "bookings" | "ring" | "foam" | "walker")
  | ("stormIn" | "seance" | "seanceBy" | "lightsBackAt")
  | ("snowFight" | "toddler" | "toddlerWaits" | "brokenBed" | "bedWaits")
  | ("thiefWaits" | "shoe" | "priscilla" | "priscillaWaits")
> => {
  const { isPlace, isWay, isThrough, isGuestRoom } = placesIn(world)
  const { sits, breath } = config.mouse
  const isMouse = recordOf<Mouse>({
    place: isPlace,
    random: isRandom,
    way: maybe(isWay),
    flees: maybe(isTrue),
    sits: whole(0, Math.max(sits.to, breath.to)),
  })
  const isMouseState: Is<MouseState> = (data): data is MouseState =>
    data === "notYet" || data === "gone" || isMouse(data)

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
  })
  const isPowerBack = recordOf<Extract<Power, { back: number }>>({
    back: isStep,
  })
  const isPower: Is<Power> = (data): data is Power =>
    isPowerCut(data) || isPowerBack(data)
  const { most, clears } = config.smoke
  /** It comes from the lobby's stove, so not to an inn without one. */
  const isSmoke = where(
    recordOf<Smoke>({
      since: isStep,
      thick: whole(0, most),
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
    }),
    ({ by, what, missed }) =>
      by === undefined
        ? what === undefined && missed === undefined
        : what !== undefined,
  )
  const isPhone = where(
    recordOf<Phone>({
      random: isRandom,
      day: whole(-1, MOST_DAYS),
      calls: listOf(isCall),
      last: maybe(isWant),
      rings: maybe(recordOf({ by: isId, since: isStep })),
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
  const isArrivals = ({ day, came, due }: Arrivals) => {
    const { onFirst, later, ...first } = config.arrivals
    const rooms = Object.keys(world.guestRooms).length
    const most = day > 0 ? rooms + later.extra.to - 1 : onFirst - came
    // On the first day they may have been held back: see firstDay.ts.
    const { comes, apart } =
      day > 0
        ? later
        : { ...first, comes: { ...first.comes, to: config.firstDay.quiet } }
    return (
      due.length <= Math.max(0, most) &&
      (day > 0 || came <= onFirst) &&
      due.every((at) => isIn(comes, at - day * MINUTES_PER_DAY)) &&
      due.every((at, i) => i === 0 || at - due[i - 1] >= apart)
    )
  }

  const isEvent = keyOf(
    Object.fromEntries(LATER_EVENTS.map(({ id }) => [id, true])),
  )
  /** All that is drawn for a day is on it, and what comes in something else is after that. */
  const isTroubles = where(
    recordOf<Troubles>({
      random: isRandom,
      day: whole(-1, MOST_DAYS),
      due: listOf(recordOf({ id: isEvent, at: isMinute })),
      seen: setOf(isEvent),
    }),
    ({ day, due }) => {
      const timeOfDue = (id: string) => due.find((each) => each.id === id)?.at
      return (
        idsOf(due).size === due.length &&
        due.every(({ id, at }) => {
          const { comes } = LATER_EVENTS.find((each) => each.id === id)!
          if ("inRain" in comes) {
            const rain = rainOn(day, config)
            return rain !== undefined && at >= rain.from && at < rain.over
          }
          return !("in" in comes) || at >= (timeOfDue(comes.in) ?? Infinity)
        }) &&
        due.every(({ at }) => dayOf(at, config) === day)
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
    turnsUp: maybe(keyOf({ late: 0, never: 0 })),
    shift: maybe(where(isShift, ({ from, until }) => from < until)),
    here: maybe(
      recordOf<NonNullable<Handyman["here"]>>({
        place: isPlace,
        through: maybe(isThrough),
        busy: maybe(recordOf({ id: isId, steps: whole(0, MOST_STEPS) })),
        says: maybe(isSaid),
      }),
    ),
  })

  return {
    mice: perId(
      Object.entries(world.guestRooms).flatMap(([room, { mouse }]) =>
        mouse ? [[room, isMouseState]] : [],
      ),
    ),
    goose: isGoose,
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
      }),
      isArrivals,
    ),
    troubles: isTroubles,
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
    thiefWaits: maybe(isMinute),
    shoe: orNull(isShoe),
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
  }
}
