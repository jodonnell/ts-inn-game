import { dayOf, MINUTES_PER_DAY } from "../clock"
import type { Config } from "../config"
import { LATER_EVENTS } from "../laterEvents"
import type {
  Bat,
  Dog,
  Bus,
  Rider,
  Feud,
  Goose,
  LockedIn,
  GooseState,
  Arrivals,
  Call,
  GameState,
  Mouse,
  MouseState,
  Maid,
  Nap,
  Power,
  Phone,
  Fumes,
  Skunk,
  Friend,
  Party,
  Troubles,
  Visit,
  Wedding,
} from "../state"
import type { Mark } from "../oldKeys"
import { matsIn } from "../naps"
import { frontDoorOf } from "../visitor"
import { canWed } from "../weddingParty"
import type { World } from "../world"
import {
  type Is,
  type Fields,
  MOST_IN_LIST,
  MOST_STEPS,
  MOST_DAYS,
  recordOf,
  perId,
  areOf,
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
      | "bat"
      | "dog"
      | "skunk"
      | "fumes"
      | "power"
      | "wind"
      | "visit"
      | "arrivals"
      | "phone"
      | "maid"
    )
  | "troubles"
  | "lockedIn"
  | ("singersGo" | "batComesBy" | "dogComesOn")
  | "feud"
  | "feudWaits"
  | "bus"
  | "nap"
  | "party"
  | "partyWaits"
  | "wedding"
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
      sits: whole(0, Math.max(sits.to, breath.to)),
    })
  const isMouse = isMouseOf(config.mouse)
  const isMouseState: Is<MouseState> = (data): data is MouseState =>
    data === "notYet" || data === "gone" || isMouse(data)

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

  const isPowerCut = recordOf<Extract<Power, { out: number }>>({
    out: isStep,
    work: whole(0, config.power.workSteps - 1),
    byHand: maybe(isTrue),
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
      envies: maybe(isTrue),
    }),
    ({ by, what, missed, envies }) =>
      by === undefined
        ? what === undefined && missed === undefined && envies === undefined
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
  const isArrivals = ({ day, came, due, named = [], met }: Arrivals) => {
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
      named.length <= due.length &&
      (met === undefined || met.length > 0) &&
      (day > 0 || came <= onFirst) &&
      due.every((at) => isIn(comes, at - day * MINUTES_PER_DAY)) &&
      due.every((at, i) => i === 0 || at - due[i - 1] >= apart)
    )
  }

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
  /** All that is drawn for a day is on it, and what comes in something else is after that. */
  const isTroubles = where(
    recordOf<Troubles>({
      random: isRandom,
      day: whole(-1, MOST_DAYS),
      due: listOf(recordOf({ id: isEvent, at: isMinute })),
      seen: setOf(isEvent),
      reservation: maybe(
        recordOf<NonNullable<Troubles["reservation"]>>({
          ...{ room: isGuestRoom, sold: maybe(isTrue) },
        }),
      ),
      bookedAt: maybe(isMinute),
      hurry: maybe(isTrue),
      stuckAt: maybe(isMinute),
    }),
    ({ day, due, bookedAt, stuckAt }) => {
      const timeOfDue = (id: string) => due.find((each) => each.id === id)?.at
      return (
        idsOf(due).size === due.length &&
        due.every(({ id, at }) => {
          const { comes } = LATER_EVENTS.find((each) => each.id === id)!
          return !("in" in comes) || at >= (timeOfDue(comes.in) ?? Infinity)
        }) &&
        due.every(({ at }) => dayOf(at, config) === day) &&
        [bookedAt, stuckAt].every(
          (at) => at === undefined || dayOf(at, config) === day,
        )
      )
    },
  )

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

  const { friends: most, stalls } = config.surpriseParty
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
      held: maybe(recordOf({ since: isStep, times: whole(1, stalls.most) })),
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

  return {
    mice: perId(
      Object.entries(world.guestRooms).flatMap(([room, { mouse }]) =>
        mouse ? [[room, isMouseState]] : [],
      ),
    ),
    goose: isGoose,
    skunk: maybe(isSkunk),
    fumes: maybe(
      recordOf<Fumes>({
        room: keyOf(world.rooms),
        left: whole(1, config.skunk.fumesSteps),
      }),
    ),
    power: orNull(isPower),
    wind: orNull(isWind),
    visit: orNull(isVisit),
    arrivals: where(
      recordOf<Arrivals>({
        day: whole(0, MOST_DAYS),
        came: whole(0, MOST_IN_LIST),
        due: listOf(isMinute),
        named: maybe(setOf(keyOf(config.named))),
        met: maybe(setOf(keyOf(config.named))),
      }),
      isArrivals,
    ),
    troubles: isTroubles,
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
    phone: isPhone,
    maid: isMaid,
  }
}
