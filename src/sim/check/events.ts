import { dayOf, MINUTES_PER_DAY } from "../clock"
import type { Config } from "../config"
import { LATER_EVENTS } from "../laterEvents"
import { GOODS } from "../goods"
import type {
  Goose,
  GooseState,
  Arrivals,
  Call,
  GameState,
  Mouse,
  MouseState,
  Maid,
  Power,
  Phone,
  Troubles,
  Valuer,
  Finding,
  Inspection,
  Inspector,
  Visit,
} from "../state"
import { frontDoorOf } from "../visitor"
import type { World } from "../world"
import {
  type Is,
  type Fields,
  MOST_IN_LIST,
  MOST_STEPS,
  MOST_DAYS,
  recordOf,
  areOf,
  perId,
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
  | "troubles"
  | ("valuer" | "valued")
  | "inspector"
  | "inspections"
> => {
  const { isPlace, isWay, isThrough } = placesIn(world)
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
      wontLeave: maybe(isTrue),
      taxiAt: maybe(isMinute),
      soundUntil: maybe(isWhole),
      clogged: maybe(
        areOf(
          new Set(Object.keys(world.guestRooms)),
          whole(0, config.toilet.workSteps - 1),
        ),
      ),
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

  const { fines, looksSteps, writesSteps, mostFine, stalls } = config.inspector
  const isInspector = recordOf<Inspector>({
    place: isPlace,
    through: maybe(isThrough),
    seen: setOf(keyOf(world.rooms)),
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

  const isSmoking: Is<"onWay" | number> = (data) =>
    data === "onWay" || isMinute(data)
  const isMaid = where(
    recordOf<Maid>({
      random: isRandom,
      day: whole(-1, MOST_DAYS),
      shift: maybe(where(isShift, ({ from, until }) => from < until)),
      tells: maybe(
        where(setOf(keyOf(config.maid.extras)), ({ length }) => length > 0),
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
    mice: perId(
      Object.entries(world.guestRooms).flatMap(([room, { mouse }]) =>
        mouse ? [[room, isMouseState]] : [],
      ),
    ),
    goose: isGoose,
    power: orNull(isPower),
    wind: orNull(isWind),
    visit: orNull(isVisit),
    arrivals: where(
      recordOf<Arrivals>({
        day: whole(0, MOST_DAYS),
        came: whole(0, MOST_IN_LIST),
        due: listOf(isMinute),
        reviewer: maybe(isTrue),
      }),
      isArrivals,
    ),
    troubles: isTroubles,
    valuer: maybe(isValuer),
    valued: maybe(isValued),
    phone: isPhone,
    maid: isMaid,
    inspector: orNull(isInspector),
    inspections: listOf(isInspection),
  }
}
