import { dayOf, MINUTES_PER_DAY } from "../clock"
import type { Config } from "../config"
import type { TellId } from "../hiring"
import { LATER_EVENTS } from "../laterEvents"
import { roomOfShoe } from "../shoe"
import { KEEPSAKES } from "../keepsakes"
import type {
  BrokenBed,
  Bookings,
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
  Phone,
  Toddler,
  Shoe,
  Priscilla,
  Troubles,
  Visit,
} from "../state"
import { frontDoorOf } from "../visitor"
import { isInStreet, type World } from "../world"
import {
  type Is,
  type Fields,
  MOST_IN_LIST,
  MOST_STEPS,
  MOST_DAYS,
  recordOf,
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
      | "wind"
      | "visit"
      | "arrivals"
      | "phone"
      | "maid"
    )
  | ("handyman" | "troubles" | "bookings")
  | "toddler"
  | "toddlerWaits"
  | "brokenBed"
  | "bedWaits"
  | "thiefWaits"
  | "shoe"
  | "priscilla"
  | "priscillaWaits"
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

  const isPowerCut = recordOf<Extract<Power, { out: number }>>({
    out: isStep,
    work: whole(0, config.power.workSteps - 1),
  })
  const isPowerBack = recordOf<Extract<Power, { back: number }>>({
    back: isStep,
  })
  const isPower: Is<Power> = (data): data is Power =>
    isPowerCut(data) || isPowerBack(data)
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
    toddler: maybe(isToddler),
    toddlerWaits: maybe(isMinute),
    power: orNull(isPower),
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
