import { brokenIn } from "@/src/sim/boards"
import { bucketIdsOf } from "@/src/sim/buckets"
import { cartAtHome, cartOnFloor } from "@/src/sim/cart"
import { isAsleep, isOffFeet } from "@/src/sim/beds"
import { isMudPatch } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_EXTRAS } from "@/src/sim/extras"
import { leakSpots, puddlesUnder } from "@/src/sim/leaks"
import { bagSizeOf, thingOf } from "@/src/sim/litter"
import { roomOfWater } from "@/src/sim/erupting"
import { foamSpotsOf } from "@/src/sim/foam"
import { puddleSpots } from "@/src/sim/geyser"
import { isLooseGoose } from "@/src/sim/goose"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import { luggageSizeOf } from "@/src/sim/luggage"
import { isLoose } from "@/src/sim/mice"
import { isWithin } from "@/src/sim/reach"
import type {
  Fighter,
  FixtureState,
  GameState,
  Guest,
  Loose,
  Luggage,
  Mud,
  Payment,
  Snowball,
  Whereabouts,
} from "@/src/sim/state"
import { firstLaundry } from "@/src/sim/state"
import { alikeIn } from "@/src/sim/stormIn"
import { isStuckIn } from "@/src/sim/walking"
import { blownTo, WIND } from "@/src/sim/wind"
import {
  findRoom,
  middleOf,
  roomAt,
  type Place,
  type World,
} from "@/src/sim/world"

/*
 * A save keeps places by room: the room something is in, and where in it from
 * the room's top left corner. So a game goes on in the same spot of the same
 * room, wherever the room is in the inn by then.
 */

/** A place as a save keeps it. */
export type RoomPlace = Readonly<{ room: string; x: number; y: number }>

type Placed = Readonly<{ place: RoomPlace }>

/** A place by its room, which is the one `at` is in. */
const byRoom = (world: World, place: Place, at: Place = place): RoomPlace => {
  const room = roomAt(world, at)
  const corner = world.rooms[room]
  return { room, x: place.x - corner.x, y: place.y - corner.y }
}

/** The size of something that lay on a floor at first. */
const sizeOf = (world: World, id: string) => {
  const { width, height } = thingOf(world, id).thing
  return { width, height }
}

/** Each thing, with what lies on a floor as `place` has it: a room says that it does. */
const withThingsPlaced = (
  things: Readonly<Record<string, Whereabouts>>,
  place: (id: string, lying: Place) => RoomPlace,
) =>
  Object.fromEntries(
    Object.entries(things).map(([id, at]) => [
      id,
      at.kind === "floor" ? place(id, at) : at,
    ]),
  )

/** Bags, towels or cups, each of a size, by the room it lies in. */
const looseByRoom = (
  world: World,
  loose: Readonly<Record<string, Loose | Luggage>>,
  sizeOf: (id: string) => Readonly<{ width: number; height: number }>,
) =>
  withThingsPlaced(loose, (id, lying) =>
    byRoom(world, lying, middleOf({ ...lying, ...sizeOf(id) })),
  )

/** Without what is where it belongs, as most things are: that keeps codes short. */
const notPutAway = (litter: GameState["litter"]) =>
  Object.fromEntries(
    Object.entries(litter).filter(([, { kind }]) => kind !== "putAway"),
  )

/** All things of this inn, put away. */
const allPutAway = ({ rooms }: World): GameState["litter"] =>
  Object.fromEntries(
    Object.values(rooms).flatMap(({ litter }) =>
      litter.map(({ id }) => [id, { kind: "putAway" }]),
    ),
  )

/** What JSON leaves out if there is nothing in it, which keeps codes short too. */
const orNothing = <T extends object>(things: T): T | undefined =>
  Object.keys(things).length > 0 ? things : undefined

/** What is so for most guests most of the time. */
const USUAL_GUEST = {
  ...{ asked: false, moved: false, wrong: null, looked: 0 },
  ...{ wet: false, sinceMud: 0, waited: 0, unanswered: 0 },
} satisfies Partial<Guest>

/** What is so for the fire while nobody puts wood on it. */
const NOT_BEGUN = { work: 0 }

/** One for each event of later days, in the order of their list. */
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"

/** What went wrong on later days, by letters, as a long game has seen them all. */
const troublesByLetter = ({ due, seen, ...rest }: GameState["troubles"]) => {
  const letterOf = (event: string) =>
    LETTERS[LATER_EVENTS.findIndex(({ id }) => id === event)]
  return {
    ...rest,
    due: orNothing(due.map(({ id, at }) => [letterOf(id), at])),
    seen: seen.map(letterOf).join("") || undefined,
  }
}

const troublesOfLetters = (data: unknown) => {
  const { due = [], seen = "", ...rest } = asRecord(data)
  const idOf = (letter: unknown) => {
    const event = LATER_EVENTS[LETTERS.indexOf(String(letter))]
    if (!event) throw new Error(`No event has the letter ${String(letter)}`)
    return event.id
  }
  return {
    ...rest,
    due: asList(due).map((each) => {
      const [letter, at] = asList(each, 2)
      return { id: idOf(letter), at }
    }),
    seen: [...String(seen)].map(idOf),
  }
}

/** What is so for most mud. */
const USUAL_MUD = { ...CONFIG.mudPatch, work: 0 } satisfies Partial<Mud>

/**
 * Without what is as usual, which a save says nothing of. What could be, but isn't,
 * comes first, so that the same game is always written the same.
 */
const butUsual = <T extends object>(each: T, usual: Partial<T>): Partial<T> => {
  const all = { ...usual, ...each }
  return Object.fromEntries(
    Object.entries(all).filter(
      ([field, value]) =>
        !Object.hasOwn(usual, field) || value !== usual[field as keyof T],
    ),
  ) as Partial<T>
}

/** What is so for a fixture that nothing has been done to. */
const USUAL_FIXTURE = { done: false, work: 0 } satisfies FixtureState

/** Throws for what isn't a record, as what a save should have one of may be anything. */
const asRecord = (data: unknown): Readonly<Record<string, unknown>> => {
  if (typeof data !== "object" || data === null || Array.isArray(data))
    throw new Error("No record")
  return data as Readonly<Record<string, unknown>>
}

/** The same for a list, of so many things if it says how many. */
const asList = (data: unknown, ...lengths: number[]): readonly unknown[] => {
  if (!Array.isArray(data)) throw new Error("No list")
  if (lengths.length > 0 && !lengths.includes(data.length))
    throw new Error(`Not so many: ${data.length}`)
  return data as readonly unknown[]
}

/** All else that is said of something. It throws if that has a field that is said elsewhere. */
const othersIn = (data: unknown, elsewhere: readonly string[]) => {
  const others = asRecord(data)
  if (elsewhere.some((field) => Object.hasOwn(others, field)))
    throw new Error("Said twice")
  return others
}

/*
 * What there may be many of is a row in a save: only its values, one after another, as
 * the names of all its fields would take up half of a code.
 */

/** What every guest has, in the order in which a save has it, */
const GUEST_ROW = [
  ...(["id", "look", "personality", "trait", "purpose"] as const),
  ...(["cameOn", "checksOut", "plan", "room"] as const),
] satisfies (keyof Guest)[]
/** and all that a payment has: another field of one has to be added here. */
const PAYMENT_ROW = Object.keys({
  guest: 0,
  room: 0,
  amount: 0,
  fullPrice: 0,
  stars: 0,
  reasons: 0,
  paidAt: 0,
} satisfies Record<keyof Payment, 0>) as (keyof Payment)[]

/** The fields of these names, from the values of a row in the same order. */
const named = (fields: readonly string[], row: readonly unknown[]) =>
  Object.fromEntries(fields.map((field, i) => [field, row[i]]))

/** Where something is, was or goes, each given another way. */
const withPlaces = <From, To>(
  thing: Readonly<{
    from?: From
    place?: From
    back?: From
    to?: From
    way?: readonly From[]
  }>,
  change: (place: From) => To,
) => ({
  ...thing,
  ...(thing.place && { place: change(thing.place) }),
  ...(thing.back && { back: change(thing.back) }),
  ...(thing.from && { from: change(thing.from) }),
  ...(thing.to && { to: change(thing.to) }),
  ...(thing.way && { way: thing.way.map(change) }),
})

/**
 * A guest as what each has, where they are, all else there is to say, and then their
 * meters: how tired they are, how much they want to get out, and how much a coffee if
 * they drink any. Those say how long after the first they were as they say, as that is
 * mostly not at all.
 */
const guestToRow = (world: World, guest: Guest) => {
  const { place, tired, restless, craving, bitten, ...said } = guest
  const { pottersTo, ...given } = said
  const rest = {
    ...given,
    ...(pottersTo && { pottersTo: byRoom(world, pottersTo) }),
    ...(bitten && {
      bitten: withPlaces(bitten, (each) => byRoom(world, each)),
    }),
  }
  const { room, x, y } = byRoom(world, place)
  const others = Object.entries(butUsual(rest, USUAL_GUEST)).filter(
    ([field]) => !(GUEST_ROW as readonly string[]).includes(field),
  )
  return [
    ...GUEST_ROW.map((field) => guest[field]),
    ...[room, x, y, withSoAsNumber(Object.fromEntries(others))],
    ...[tired.level, tired.at, tired.rises, tired.falls],
    ...[restless, craving].flatMap((each) =>
      each ? [each.level, each.at - tired.at, each.rises] : [],
    ),
  ]
}

const OF_GUEST = GUEST_ROW.length
/** How long a row is for a guest who drinks no coffee, and for one who does. */
const GUEST_LENGTHS = [OF_GUEST + 11, OF_GUEST + 14]

/** What a row says of a guest elsewhere than among all else. */
const NOT_OTHERS = [...GUEST_ROW, "place", "tired", "restless", "craving"]

/**
 * All that can be so of a guest, or not, of what isn't said in a row. A save says it in one
 * number, which has a bit for each in this order. To change that takes a new version of
 * saves. Any other is said by its name, so a new one needn't be here.
 */
const CAN_BE_SO = [
  ...(["asked", "moved", "wet", "wasHere", "cameLater"] as const),
  ...(["worksHere", "abed", "walked", "hungover", "fineBed"] as const),
  ...(["sawMouse", "sawCobwebs", "sawBrokenFloor", "sawLitter"] as const),
  ...(["madeUp", "notMadeUp", "lateWish", "noCoffee", "ignored"] as const),
  ...(["disturbed", "wantedQuiet", "heardSinging", "heardWasher"] as const),
  ...(["heardKaraoke", "doorLeftOpen", "cookies", "bathrobes"] as const),
  ...(["leavesMess", "tellsOfDoor", "passed"] as const),
  ...(["coldShower", "inFoam", "washerBanged"] as const),
  ...(["wetBed", "wetSlippers", "shelters", "coopedUp"] as const),
  ...(["sawGhost", "goodSeance", "snowed", "accused"] as const),
  "foundInBed",
] satisfies readonly (keyof Guest)[]

/** The same of a guest, with that as a number, if anything is so. */
const withSoAsNumber = (guest: Readonly<Record<string, unknown>>) => {
  const isIn = (field: string) =>
    guest[field] === true && CAN_BE_SO.some((each) => each === field)
  const is = CAN_BE_SO.reduce(
    (sum, field, i) => (isIn(field) ? sum + 2 ** i : sum),
    0,
  )
  const others = Object.entries(guest).filter(([field]) => !isIn(field))
  return { ...Object.fromEntries(others), ...(is > 0 && { is }) }
}

/** What is so by such a number. It throws for one that says anything else, or nothing. */
const soByNumber = (is: unknown) => {
  if (is === undefined) return {}
  const number = Number(is)
  const isOne = Number.isInteger(is) && number > 0
  if (!isOne || number >= 2 ** CAN_BE_SO.length) throw new Error("Not so")
  return Object.fromEntries(
    CAN_BE_SO.flatMap((field, i) =>
      Math.floor(number / 2 ** i) % 2 === 1 ? [[field, true]] : [],
    ),
  )
}

/**
 * Who only came in for shelter from a storm has a shorter row, without all that goes for
 * each of them: see stormIn.ts.
 */
const SHELTER_ROW = ["id", "look", "plan"] satisfies (keyof Guest)[]
const SHELTERS = { ...USUAL_GUEST, room: null, ...alikeIn(CONFIG) }

const sheltererToRow = (world: World, { place, ...guest }: Guest) => {
  const { room, x, y } = byRoom(world, place)
  const others = Object.entries(butUsual(guest, SHELTERS)).filter(
    ([field]) =>
      !(SHELTER_ROW as readonly string[]).includes(field) &&
      !["tired", "restless"].includes(field),
  )
  return [
    ...SHELTER_ROW.map((field) => guest[field]),
    ...[room, x, y, withSoAsNumber(Object.fromEntries(others))],
  ]
}

const sheltererOfRow = (row: readonly unknown[]) => {
  const [room, x, y, others] = row.slice(SHELTER_ROW.length)
  const elsewhere = [...SHELTER_ROW, "place", ...CAN_BE_SO]
  const { is, ...said } = othersIn(others, elsewhere)
  return {
    ...{ ...SHELTERS, ...said, ...soByNumber(is) },
    ...named(SHELTER_ROW, row),
    place: { room, x, y } as RoomPlace,
  } as Partial<Guest> & Placed
}

/** The same guest again, still by their room. It throws for a row of another length. */
const guestOfRow = (saved: unknown) => {
  const row = asList(saved, ...GUEST_LENGTHS, SHELTER_ROW.length + 4)
  if (row.length === SHELTER_ROW.length + 4) return sheltererOfRow(row)
  const [room, x, y, others, ...meters] = row.slice(OF_GUEST)
  const [level, at, rises, falls] = meters
  const from = (first: number) => ({
    // What is no number is refused by the check of the state.
    ...{ level: meters[first], at: Number(at) + Number(meters[first + 1]) },
    rises: meters[first + 2],
  })
  const { is, ...said } = othersIn(others, [...NOT_OTHERS, ...CAN_BE_SO])
  const guest = {
    ...{
      ...USUAL_GUEST,
      ...said,
      ...soByNumber(is),
      ...named(GUEST_ROW, row),
    },
    place: { room, x, y } as RoomPlace,
  } as Partial<Guest> & Placed
  return {
    ...guest,
    // Who is asleep gets less tired.
    tired: { level, at, isFalling: isAsleep(guest), rises, falls },
    restless: from(4),
    ...(meters.length === 10 && { craving: from(7) }),
  }
}

/** The step and the guest in the id of a patch that one has left: see mud.ts. */
const LEFT_BY = /^mud-(0|-?[1-9]\d{0,14})-(.+)$/s

/** What is unusual about a patch, but for where it is. */
const unusualOf = (patch: Omit<Mud, "id">) => {
  const { x: _, y: __, ...others } = butUsual(patch, USUAL_MUD)
  void [_, __]
  return others
}

/**
 * The places that the wind blows mud to, or that a geyser or a leak leaves water in, given
 * who a patch is by. There are none for what somebody has left.
 */
const spotsBy = (world: World, by: string): readonly Place[] => {
  if (by === WIND) return blownTo(world, CONFIG)
  const leak = leakSpots(world, CONFIG).find(({ id }) => id === by)
  if (leak) return puddlesUnder(leak, CONFIG)
  const room = roomOfWater(by)
  return room === undefined ? [] : puddleSpots(world, room, CONFIG)
}

/** Which of those this is, or -1. */
const spotAt = (world: World, by: string, { x, y }: Place) =>
  spotsBy(world, by).findIndex((each) => each.x === x && each.y === y)

/**
 * Each patch, the oldest first: how many steps after the one before it was left, or
 * its id if that says no step. Then where it is, and the room, who left it, and what is
 * unusual about it, but not if the first two are as before and there is nothing of that.
 * What the wind has blown in, or a geyser or a leak left, has that and a number instead, which say
 * where it is.
 */
const mudToRows = (world: World, mud: GameState["mud"]) => {
  let last: Readonly<{ step: number; room?: string; by?: string }> = { step: 0 }
  return mud.map(({ id, ...patch }) => {
    const { room, x, y } = byRoom(world, patch, middleOf(patch))
    const [, at, by] = LEFT_BY.exec(id) ?? []
    if (at === undefined || by === undefined)
      return [id, x, y, room, unusualOf(patch)]
    const step = Number(at)
    const after = step - last.step
    const others = unusualOf(patch)
    const isUsual = Object.keys(others).length === 0
    const isAsBefore = room === last.room && by === last.by
    last = { step, room, by }
    const spot = isUsual ? spotAt(world, by, patch) : -1
    if (spot >= 0) return [after, by, spot]
    return isAsBefore && isUsual
      ? [after, x, y]
      : [after, x, y, room, by, others]
  })
}

/** Where that spot is. It throws if this inn has none such. */
const placeOfSpot = (world: World, by: string, which: unknown): RoomPlace => {
  const place = spotsBy(world, by)[which as number] as Place | undefined
  if (!place) throw new Error("No such spot")
  return byRoom(world, place, middleOf({ ...CONFIG.mudPatch, ...place }))
}

/** The same patches again, still by their room. It throws if a row says too little. */
const mudOfRows = (world: World, saved: unknown): readonly RoomPlace[] => {
  let last: Readonly<{ step: number; room?: unknown; by?: unknown }> = {
    step: 0,
  }
  return asList(saved).map((each) => {
    const [first, second, third, ...rest] = asList(each, 3, 5, 6)
    const isAtSpot = typeof second === "string"
    const {
      room: whose,
      x,
      y,
    } = isAtSpot
      ? placeOfSpot(world, second, third)
      : { room: undefined, x: second, y: third }
    const patch = (id: string, room: unknown, others: unknown) =>
      ({
        ...USUAL_MUD,
        ...othersIn(others, ["id", "room", "x", "y"]),
        id,
        room,
        x,
        y,
      }) as unknown
    if (typeof first === "string") {
      const [room, others] = asList(rest, 2)
      return patch(first, room, others) as RoomPlace
    }
    if (!Number.isInteger(first)) throw new Error("No step")
    const [room, by, others] =
      rest.length > 0
        ? asList(rest, 3)
        : isAtSpot
          ? [whose, second, {}]
          : [last.room, last.by, {}]
    if (typeof by !== "string") throw new Error("Nobody left it")
    last = { step: last.step + (first as number), room, by }
    return patch(`mud-${last.step}-${by}`, room, others) as RoomPlace
  })
}

/** Who has the key of each room, if it is nobody else: its guest, or it is on the rack. */
const usualKeys = (
  { guestRooms }: World,
  guests: readonly Partial<Pick<Guest, "id" | "room" | "plan">>[],
): Readonly<Record<string, unknown>> =>
  Object.fromEntries(
    Object.keys(guestRooms).map((each) => {
      const has = guests.find(
        ({ room, plan }) => room === each && plan !== "leave",
      )
      return [each, has ? { kind: "guest", id: has.id } : "rack"]
    }),
  )

/** The keys that somebody else has. */
const unusualKeys = (world: World, { keys, guests }: GameState) => {
  const usual = usualKeys(world, guests)
  return Object.fromEntries(
    Object.entries(keys).filter(
      ([room, holder]) =>
        JSON.stringify(holder) !== JSON.stringify(usual[room]),
    ),
  )
}

/*
 * Of cobwebs and broken floorboards there are many, and once players have seen to them
 * the state has something to say of each. So a save has one list for all cobwebs, and
 * one for all boards, without their ids: by those they are in order, whichever way the
 * rooms are. Each is 0 there if it is as at first.
 */

const websOf = ({ rooms }: World): readonly string[] =>
  Object.values(rooms)
    .flatMap(({ webs = [] }) => webs.map(({ id }) => id))
    .sort()

const boardsOf = (world: World): readonly string[] =>
  [...brokenIn(world)].sort()

/** What `say` says of each of these that isn't as at first, or nothing if all are. */
const listOf = <T>(
  ids: readonly string[],
  things: Readonly<Record<string, T>>,
  say: (thing: T) => unknown,
) =>
  Object.keys(things).length > 0
    ? ids.map((id) => (Object.hasOwn(things, id) ? say(things[id]) : 0))
    : undefined

/** The same things again, of a list if there is any. One that this inn hasn't is forgotten. */
const ofList = (
  ids: readonly string[],
  list: unknown,
  read: (said: unknown) => unknown,
) =>
  Object.fromEntries(
    asList(list === undefined ? [] : list).flatMap((said, i) =>
      said === 0 || i >= ids.length ? [] : [[ids[i], read(said)]],
    ),
  )

/** What is in the laundry, but for what is as at first. */
const laundryToSave = ({ lent, ...others }: GameState["laundry"]) => {
  const { lent: _, ...first } = firstLaundry(CONFIG)
  void _
  return {
    ...butUsual(others, first),
    ...(Object.keys(lent).length > 0 && { lent }),
  }
}

/**
 * The foam with a number for each spot, from the washer on to the last that has some: 0 for
 * none there, or one more than the steps of work it has had.
 */
const foamToSave = (world: World, foam: GameState["foam"]) => {
  if (!foam) return undefined
  const all = foamSpotsOf(world)
  const isThere = ({ id }: { id: string }) => Object.hasOwn(foam.spots, id)
  const spots = all
    .slice(0, all.findLastIndex(isThere) + 1)
    .map((spot) => (isThere(spot) ? foam.spots[spot.id] + 1 : 0))
  return { ...foam, spots }
}

/** Each leak as its number among all that there can be, and how long it has dripped. */
const leaksToSave = (world: World, leaks: GameState["leaks"]) => {
  const ids = leakSpots(world, CONFIG).map(({ id }) => id)
  const rows = Object.entries(leaks).map(([id, at]) => [ids.indexOf(id), at])
  return rows.length > 0 ? rows : undefined
}

/** The same leaks again. One that this inn can't have is forgotten. */
const leaksInInn = (world: World, saved: unknown) => {
  const spots = leakSpots(world, CONFIG)
  return Object.fromEntries(
    asList(saved ?? []).flatMap((row) => {
      const [which, at] = asList(row, 2)
      const spot = spots.at(which as number)
      return spot ? [[spot.id, at]] : []
    }),
  )
}

/** Each bucket as its number, who has it or where it stands, and how much is in it. */
const bucketsToSave = (world: World, buckets: GameState["buckets"]) => {
  const ids = bucketIdsOf(CONFIG)
  const { bucketSize } = CONFIG.leaks
  const rows = Object.entries(buckets).map(([id, bucket]) => {
    const which = ids.indexOf(id)
    if (bucket.kind === "carried") return [which, bucket.by, bucket.water]
    const middle = middleOf({ ...bucket, ...bucketSize })
    const { room, x, y } = byRoom(world, bucket, middle)
    return [which, room, x, y, bucket.water]
  })
  return rows.length > 0 ? rows : undefined
}

/** The same buckets again, still by their room. */
const bucketsOfRows = (saved: unknown) =>
  Object.fromEntries(
    asList(saved ?? []).map((row) => {
      const [which, where, ...rest] = asList(row, 3, 5)
      const [water] = rest.slice(-1)
      const at =
        rest.length === 1
          ? { kind: "carried", by: where }
          : { room: where, x: rest[0], y: rest[1] }
      return [bucketIdsOf(CONFIG)[which as number], { ...at, water }]
    }),
  )

/** The cart by its room, unless it is where it was at first. */
const cartToSave = (world: World, state: GameState) => {
  const { cart } = state
  if (cart?.kind !== "floor") return cart ?? undefined
  const home = cartAtHome(world, CONFIG)
  const isAtHome =
    home?.kind === "floor" && home.x === cart.x && home.y === cart.y
  return isAtHome
    ? undefined
    : {
        ...{ ...cart },
        ...byRoom(world, cart, middleOf(cartOnFloor(state, CONFIG)!)),
      }
}

/** The bins or the big cans of this inn, each with nothing in it. */
const emptyIn = (
  { rooms }: World,
  kind: "bin" | "can",
): Readonly<Record<string, number>> =>
  Object.fromEntries(
    Object.entries(rooms).flatMap(([room, has]) =>
      has[kind] ? [[room, 0]] : [],
    ),
  )

/** Every fixture of this inn, with what a save says of it. */
const fixturesInInn = ({ rooms }: World, saved: unknown) => {
  const said = asRecord(saved)
  const ids = Object.values(rooms).flatMap(({ fixtures }) =>
    fixtures.map(({ id }) => id),
  )
  return Object.fromEntries(
    [...new Set([...ids, ...Object.keys(said)])].map((id) => [
      id,
      { ...USUAL_FIXTURE, ...(Object.hasOwn(said, id) && asRecord(said[id])) },
    ]),
  )
}

/** A saved séance, with the place of what makes its noises on the map again. */
const withTeethInInn = (world: World, seance: Record<string, unknown>) => {
  const teeth = asRecord(seance.teeth)
  return {
    ...seance,
    teeth: { ...teeth, at: inInn(world, teeth.at as RoomPlace) },
  }
}

/** What each neighbor in a snowball fight has, in order, before where they are and go, */
const FIGHTER_ROW = [
  ...(["id", "look", "next", "left", "hits"] as const),
] satisfies (keyof Fighter)[]
/** and what a snowball has, before from where to where it flies, and at whom. */
const BALL_ROW = ["by", "since", "lands"] satisfies (keyof Snowball)[]

const spotToRow = (world: World, place: Place) => {
  const { room, x, y } = byRoom(world, place)
  return [room, x, y]
}
const fighterToRow = (world: World, fighter: Fighter) => {
  const {
    id: _,
    look: __,
    next: ___,
    left: ____,
    hits: _____,
    ...all
  } = fighter
  void [_, __, ___, ____, _____]
  const { place, way, ...others } = all
  return [
    ...FIGHTER_ROW.map((field) => fighter[field]),
    ...[spotToRow(world, place), way?.map((at) => spotToRow(world, at)) ?? 0],
    others,
  ]
}
const ballToRow = (world: World, ball: Snowball) => [
  ...BALL_ROW.map((field) => ball[field]),
  ...[spotToRow(world, ball.from), spotToRow(world, ball.to)],
  ...(ball.at === undefined ? [] : [ball.at]),
]

/**
 * Everybody's place, all mud's and all that lies on a floor, by their room, as
 * a save keeps them.
 */
export const placedByRoom = (world: World, state: GameState) => ({
  ...state,
  players: state.players.map((player) => ({
    ...player,
    place: byRoom(world, player.place),
  })),
  guests: state.guests.map((guest) =>
    guest.shelters && !guest.bitten
      ? sheltererToRow(world, guest)
      : guestToRow(world, guest),
  ),
  maid: {
    ...state.maid,
    ...(state.maid.here && {
      here: {
        ...state.maid.here,
        place: byRoom(world, state.maid.here.place),
      },
    }),
  },
  ...(state.handyman?.here && {
    handyman: {
      ...state.handyman,
      here: {
        ...state.handyman.here,
        place: byRoom(world, state.handyman.here.place),
      },
    },
  }),
  mice: Object.fromEntries(
    Object.entries(state.mice).map(([room, mouse]) => [
      room,
      isLoose(mouse)
        ? withPlaces(mouse, (place) => byRoom(world, place))
        : mouse,
    ]),
  ),
  // Nothing is said of it until it has come.
  goose: isLooseGoose(state.goose)
    ? withPlaces(state.goose, (place) => byRoom(world, place))
    : state.goose === "notYet"
      ? undefined
      : state.goose,
  phone: {
    ...state.phone,
    // Of most calls there is only to say when they come.
    calls: state.phone.calls.map((call) =>
      Object.keys(call).length === 1 ? call.at : call,
    ),
  },
  // Nor of a ring while none is down a drain.
  ring: state.ring ?? undefined,
  // Mostly it stands in its place.
  walker:
    state.walker && withPlaces(state.walker, (place) => byRoom(world, place)),
  seance: state.seance && {
    ...state.seance,
    teeth: {
      ...state.seance.teeth,
      at: byRoom(world, state.seance.teeth.at),
    },
  },
  ...(state.snowFight && {
    snowFight: {
      ...state.snowFight,
      fighters: state.snowFight.fighters.map((each) =>
        fighterToRow(world, each),
      ),
      balls: state.snowFight.balls.map((each) => ballToRow(world, each)),
    },
  }),
  ...(state.toddler && {
    toddler: withPlaces(state.toddler, (place) => byRoom(world, place)),
  }),
  // Nothing is said of a shoe that nobody misses, or a broken bed while there is none.
  shoe: state.shoe ?? undefined,
  brokenBed: state.brokenBed
    ? {
        ...state.brokenBed,
        spare: byRoom(world, state.brokenBed.spare),
      }
    : undefined,
  // Mud is in the room its middle is in.
  mud: mudToRows(world, state.mud),
  payments: state.payments.map((paid) =>
    PAYMENT_ROW.map((field) => paid[field]),
  ),
  keys: unusualKeys(world, state),
  bins: butUsual(state.bins, emptyIn(world, "bin")),
  fixtures: Object.fromEntries(
    Object.entries(state.fixtures)
      .map(([id, each]) => [id, butUsual(each, USUAL_FIXTURE)] as const)
      .filter(([, each]) => Object.keys(each).length > 0),
  ),
  // One that isn't there is shut.
  doors: butUsual(
    state.doors,
    Object.fromEntries(Object.keys(state.doors).map((id) => [id, false])),
  ),
  // So is what lies on a floor.
  litter: withThingsPlaced(notPutAway(state.litter), (id, lying) =>
    byRoom(world, lying, middleOf({ ...lying, ...sizeOf(world, id) })),
  ),
  fire: butUsual(state.fire, NOT_BEGUN),
  foam: foamToSave(world, state.foam),
  smoke: state.smoke ?? undefined,
  stormIn: state.stormIn ?? undefined,
  troubles: troublesByLetter(state.troubles),
  webs: listOf(websOf(world), state.webs, (web) =>
    "backAt" in web ? web.backAt : web,
  ),
  boards: listOf(boardsOf(world), state.boards, (board) =>
    board === "mended" ? 1 : board,
  ),
  closedRooms: state.closedRooms.length > 0 ? state.closedRooms : undefined,
  stormHit: orNothing(state.stormHit),
  reopensOn: orNothing(state.reopensOn),
  innOwns: state.innOwns.length > 0 ? state.innOwns : undefined,
  kitchen: state.kitchen ?? undefined,
  extras: Object.values(state.extras).some((days) => days.length > 0)
    ? state.extras
    : undefined,
  // Mostly there are none.
  cans: orNothing(butUsual(state.cans, emptyIn(world, "can"))),
  bags: orNothing(
    looseByRoom(world, state.bags, (id) => bagSizeOf(id, CONFIG)),
  ),
  towels: orNothing(
    Object.fromEntries(
      Object.entries(
        looseByRoom(world, state.towels, () => CONFIG.towel.size),
      ).map(([id, at]) => {
        const { is, count } = state.towels[id]
        return [id, { ...at, is, count }]
      }),
    ),
  ),
  cups: orNothing(looseByRoom(world, state.cups, () => CONFIG.coffee.cupSize)),
  keepsakes: orNothing(
    looseByRoom(world, state.keepsakes, () => CONFIG.keepsakes.size),
  ),
  trays: orNothing(
    Object.fromEntries(
      Object.entries(
        looseByRoom(world, state.trays, () => CONFIG.breakfast.traySize),
      ).map(([id, at]) => {
        const { toast, eggs, since, used } = state.trays[id]
        return [id, { ...at, toast, eggs, since, used }]
      }),
    ),
  ),
  linen: orNothing(
    Object.fromEntries(
      Object.entries(
        looseByRoom(world, state.linen, () => CONFIG.linen.size),
      ).map(([id, at]) => [id, { ...at, is: state.linen[id].is }]),
    ),
  ),
  luggage: orNothing(
    looseByRoom(world, state.luggage, (id) => luggageSizeOf(id, CONFIG)),
  ),
  cart: cartToSave(world, state),
  leaks: leaksToSave(world, state.leaks),
  buckets: bucketsToSave(world, state.buckets),
  laundry: orNothing(laundryToSave(state.laundry)),
})

/** Where something kept by its room is in this inn. */
const inInn = <T extends RoomPlace>(world: World, { room, ...rest }: T) => {
  if (!Object.hasOwn(world.rooms, room)) {
    throw new Error(`There is no room "${room}"`)
  }
  if (!Number.isInteger(rest.x) || !Number.isInteger(rest.y)) {
    throw new Error(`No place: ${rest.x}, ${rest.y}`)
  }
  const corner = world.rooms[room]
  return { ...rest, x: corner.x + rest.x, y: corner.y + rest.y }
}

/** Which doors of this inn are open in a save. One it doesn't have open is closed. */
const openDoorsIn = (world: World, doors: unknown): GameState["doors"] => {
  const saved = (doors ?? {}) as Readonly<Record<string, unknown>>
  return Object.fromEntries(
    Object.values(world.rooms).flatMap((room) =>
      room.doors.map(({ id }) => [id, saved[id] === true]),
    ),
  )
}

/** The mice of a save, where they are in this inn, and are on their way to. */
const miceInInn = (world: World, mice: unknown) =>
  Object.fromEntries(
    Object.entries(asRecord(mice)).map(([room, saved]) => [
      room,
      typeof saved === "object" && saved !== null
        ? withPlaces(saved as Placed, (place) => inInn(world, place))
        : saved,
    ]),
  )

/** The place that three values of a row say, in this inn. */
const spotInInn = (world: World, saved: unknown) => {
  const [room, x, y] = asList(saved, 3)
  return inInn(world, { room, x, y } as RoomPlace)
}
const fighterOfRow = (world: World, saved: unknown) => {
  const row = asList(saved, FIGHTER_ROW.length + 3)
  const [at, way, others] = row.slice(FIGHTER_ROW.length)
  return {
    ...othersIn(others, [...FIGHTER_ROW, "place", "way"]),
    ...named(FIGHTER_ROW, row),
    place: spotInInn(world, at),
    ...(way !== 0 && {
      way: asList(way).map((corner) => spotInInn(world, corner)),
    }),
  }
}
const ballOfRow = (world: World, saved: unknown) => {
  const row = asList(saved, BALL_ROW.length + 2, BALL_ROW.length + 3)
  const [from, to, at] = row.slice(BALL_ROW.length)
  return {
    ...named(BALL_ROW, row),
    ...{ from: spotInInn(world, from), to: spotInInn(world, to) },
    ...(at !== undefined && { at }),
  }
}

/** A snowball fight of a save, where it is in this inn. */
const snowFightInInn = (world: World, saved: unknown) => {
  const { fighters, balls, ...fight } = asRecord(saved)
  return {
    ...fight,
    fighters: asList(fighters).map((each) => fighterOfRow(world, each)),
    balls: asList(balls).map((each) => ballOfRow(world, each)),
  }
}

/** The broken bed of a save, with the spare one where it is in this inn, or null if none is. */
const brokenBedInInn = (world: World, saved: unknown) => {
  if (typeof saved !== "object" || saved === null) return null
  const { spare } = saved as Readonly<{ spare: RoomPlace }>
  return { ...saved, spare: inInn(world, spare) }
}

/** How far apart the spots are that somebody stuck may be put on. */
const STEP = CONFIG.unitsPerTile / 8

/**
 * The spots of a room where somebody can stand, with these doors open: one
 * every STEP across it, in order.
 */
const standingSpotsIn = (
  world: World,
  doors: GameState["doors"],
  room: string,
): Place[] => {
  const { x, y, width, height } = world.rooms[room]
  const spots: Place[] = []
  for (let across = x; across < x + width; across += STEP) {
    for (let down = y; down < y + height; down += STEP) {
      const spot = { x: across, y: down }
      if (
        findRoom(world, spot) === room &&
        !isStuckIn(world, doors, spot, CONFIG)
      ) {
        spots.push(spot)
      }
    }
  }
  return spots
}

const squaredDistance = (one: Place, other: Place) =>
  (one.x - other.x) ** 2 + (one.y - other.y) ** 2

/** The foam of a save. Any on a spot that this inn doesn't have is forgotten. */
const foamInInn = (world: World, saved: unknown) => {
  if (saved === undefined) return null
  const { spots, ...foam } = asRecord(saved)
  const all = foamSpotsOf(world)
  return {
    ...foam,
    spots: Object.fromEntries(
      asList(spots).flatMap((said, i) =>
        said === 0 || i >= all.length
          ? []
          : [[all[i].id, typeof said === "number" ? said - 1 : said]],
      ),
    ),
  }
}

type Patch = Place & Readonly<{ width: number; height: number }>

/**
 * Whether mud lies on nothing: its middle, by which the game knows its room,
 * isn't in that room any more, or something of the room stands on it. Only a
 * patch that is right but for where it lies: the check of the state refuses
 * any other.
 */
const isOnNothing = (world: World, room: string, mud: unknown) => {
  if (!isMudPatch(CONFIG)(mud)) return false
  const middle = middleOf(mud as Patch)
  const { furniture, fixtures } = world.rooms[room]
  return (
    findRoom(world, middle) !== room ||
    [...furniture, ...fixtures].some((thing) => isWithin(middle, thing))
  )
}

/**
 * Everybody, all mud and all that lies on a floor, where they are in this inn,
 * from the state of a save that nothing has checked yet. It throws if a room isn't in this inn. All is in
 * the order it was, so the same game is always written the same.
 *
 * Nobody is stuck: whoever can't stand where they were, as their room changed,
 * is put on its nearest spot where they can. Who is in bed or on a chair stays there. Somebody in the doorway of an open
 * door can. Mud on nothing is gone. The doors are this inn's.
 */
export const placedInInn =
  (world: World) => (state: Readonly<Record<string, unknown>>) => {
    const doors = openDoorsIn(world, state.doors)
    const canStand = (room: string, spot: Place) =>
      findRoom(world, spot) === room && !isStuckIn(world, doors, spot, CONFIG)
    // Found once for each room, and only for those somebody is stuck in.
    const spotsIn = new Map<string, Place[]>()
    /**
     * The spot of a room nearest to this place where somebody can stand: the
     * place itself, if they can. If there is none, which no room the world
     * check lets through has, it stays.
     */
    const standingSpot = (room: string, place: Place): Place => {
      if (canStand(room, place)) return place
      const spots = spotsIn.get(room) ?? standingSpotsIn(world, doors, room)
      spotsIn.set(room, spots)
      return (
        spots.reduce<Place | undefined>(
          (best, spot) =>
            best && squaredDistance(best, place) <= squaredDistance(spot, place)
              ? best
              : spot,
          undefined,
        ) ?? place
      )
    }
    const thingsInInn = (things: unknown) =>
      Object.fromEntries(
        Object.entries(
          (things ?? {}) as Readonly<Record<string, Partial<RoomPlace>>>,
        ).map(([id, at]) => [
          id,
          at.room === undefined
            ? at
            : { kind: "floor", ...inInn(world, at as RoomPlace) },
        ]),
      )
    const withPlace = <T extends Placed>(each: T) => ({
      ...each,
      place: standingSpot(each.place.room, inInn(world, each.place)),
    })
    const guests = asList(state.guests).map((saved) => {
      const { bitten, pottersTo, ...guest } = guestOfRow(saved)
      const each = {
        ...guest,
        ...(pottersTo && {
          pottersTo: inInn(world, pottersTo as unknown as RoomPlace),
        }),
        ...(bitten && {
          bitten: withPlaces(bitten as Readonly<{ back?: RoomPlace }>, (at) =>
            inInn(world, at),
          ),
        }),
      }
      // Nobody can stand there.
      return isOffFeet(each)
        ? { ...each, place: inInn(world, each.place) }
        : withPlace(each)
    })
    const { here, ...maid } = asRecord(state.maid)
    const him = asRecord(state.handyman ?? {})
    return {
      ...state,
      maid: {
        ...maid,
        ...(here !== undefined && { here: withPlace(here as Placed) }),
      },
      ...(him.here !== undefined && {
        handyman: { ...him, here: withPlace(him.here as Placed) },
      }),
      fixtures: fixturesInInn(world, state.fixtures),
      bins: { ...emptyIn(world, "bin"), ...asRecord(state.bins) },
      keys: { ...usualKeys(world, guests), ...asRecord(state.keys) },
      payments: asList(state.payments).map((paid) =>
        named(PAYMENT_ROW, asList(paid, PAYMENT_ROW.length)),
      ),
      // Those of this inn: a new one is shut, and one there is no more is gone.
      doors,
      players: (state.players as readonly Placed[]).map(withPlace),
      guests,
      mice: miceInInn(world, state.mice),
      goose:
        typeof state.goose === "object" && state.goose !== null
          ? withPlaces(state.goose as Placed, (at) => inInn(world, at))
          : (state.goose ?? "notYet"),
      phone: {
        ...asRecord(state.phone),
        calls: asList(asRecord(state.phone).calls).map((call) =>
          typeof call === "number" ? { at: call } : call,
        ),
      },
      ring: state.ring ?? null,
      ...(state.walker !== undefined && {
        walker: withPlaces(state.walker as Placed, (at) => inInn(world, at)),
      }),
      ...(state.seance !== undefined && {
        seance: withTeethInInn(world, asRecord(state.seance)),
      }),
      ...(state.snowFight !== undefined && {
        snowFight: snowFightInInn(world, state.snowFight),
      }),
      ...(state.toddler !== undefined && {
        toddler: withPlaces(state.toddler as Placed, (at) => inInn(world, at)),
      }),
      brokenBed: brokenBedInInn(world, state.brokenBed),
      shoe: state.shoe ?? null,
      mud: mudOfRows(world, state.mud).flatMap((each) => {
        const placed = inInn(world, each)
        return isOnNothing(world, each.room, placed) ? [] : [placed]
      }),
      // What a save doesn't have is put away.
      litter: { ...allPutAway(world), ...thingsInInn(state.litter) },
      webs: ofList(websOf(world), state.webs, (said) =>
        typeof said === "number" ? { backAt: said } : said,
      ),
      boards: ofList(boardsOf(world), state.boards, (said) =>
        said === 1 ? "mended" : said,
      ),
      foam: foamInInn(world, state.foam),
      closedRooms: state.closedRooms ?? [],
      stormHit: state.stormHit ?? {},
      reopensOn: state.reopensOn ?? {},
      innOwns: state.innOwns ?? [],
      kitchen: state.kitchen ?? null,
      extras: state.extras ?? NO_EXTRAS,
      fire: { ...NOT_BEGUN, ...(state.fire as Partial<GameState["fire"]>) },
      smoke: state.smoke ?? null,
      stormIn: state.stormIn ?? null,
      troubles: troublesOfLetters(state.troubles),
      cans: {
        ...emptyIn(world, "can"),
        ...(state.cans !== undefined && asRecord(state.cans)),
      },
      bags: thingsInInn(state.bags),
      towels: thingsInInn(state.towels),
      cups: thingsInInn(state.cups),
      keepsakes: thingsInInn(state.keepsakes),
      trays: thingsInInn(state.trays),
      linen: thingsInInn(state.linen),
      luggage: thingsInInn(state.luggage),
      cart:
        state.cart === undefined
          ? cartAtHome(world, CONFIG)
          : thingsInInn({ cart: state.cart }).cart,
      leaks: leaksInInn(world, state.leaks),
      buckets: thingsInInn(bucketsOfRows(state.buckets)),
      laundry: {
        ...firstLaundry(CONFIG),
        ...(state.laundry !== undefined && asRecord(state.laundry)),
      },
    }
  }
